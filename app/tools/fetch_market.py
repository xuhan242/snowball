#!/usr/bin/env python
"""fetch_market.py - 从行情转载库拉取指数收盘、股息率与国债收益率曲线。

凭据来源（按优先级）：
  1) 环境变量 WIND_DSN，形如 mysql://user:pass@host:port/db
  2) 环境变量 WIND_HOST / WIND_PORT / WIND_DB / WIND_USER / WIND_PASSWORD
  3) 本机凭据文档：%USERPROFILE%\.snowball\wind_doc.txt 写一行文档绝对路径，或把文档放到 app/wind_db.md

输出：tools/.cache/market_raw.json（供 tools/build_snapshot.mjs 生成前端快照）。
凭据不会写入任何输出文件；日志只打印非敏感摘要。

用法：
  python tools/fetch_market.py --dry     # 只探测连通性与最新交易日
  python tools/fetch_market.py           # 全量拉取
"""
import argparse
import datetime as dt
import json
import os
import re
import sys
from urllib.parse import urlparse

try:
    import pymysql
except ImportError:
    sys.exit("缺少 pymysql：pip install pymysql")

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, ".cache")
OUT = os.path.join(CACHE, "market_raw.json")
def doc_candidates():
    out = []
    if os.environ.get("WIND_DOC"):
        out.append(os.environ["WIND_DOC"])
    pointer = os.path.join(os.path.expanduser("~"), ".snowball", "wind_doc.txt")
    if os.path.exists(pointer):
        try:
            line = open(pointer, encoding="utf-8").read().strip().splitlines()[0].strip()
            if line:
                out.append(line)
        except (OSError, IndexError):
            pass
    out.append(os.path.join(HERE, "..", "wind_db.md"))
    return out

INDICES = [
    "000300.SH", "000905.SH", "000852.SH",
    "000016.SH", "399006.SZ", "000688.SH",
]
CURVE_TERMS = ["0.25", "0.5", "1", "2", "3", "5", "7", "10"]
HIST_START = "20180101"
CRISIS_START, CRISIS_END = "20150612", "20151231"


def parse_doc_conn():
    for path in doc_candidates():
        if not path or not os.path.exists(path):
            continue
        text = open(path, encoding="utf-8", errors="replace").read()
        # 表格行形如：| host | `xxx` |
        def grab(key):
            m = re.search(r"\|\s*" + key + r"\s*\|\s*`?([^`|\r\n]+)`?\s*\|", text, re.I)
            return m.group(1).strip() if m else None
        host, port, db = grab("host"), grab("port"), grab("database")
        user, pwd = grab("user"), grab("password")
        if host and db and user:
            return {
                "host": host,
                "port": int(port or 3306),
                "database": db,
                "user": user,
                "password": pwd or "",
                "source": os.path.basename(path),
            }
    return None


def connection_params():
    dsn = os.environ.get("WIND_DSN")
    if dsn:
        u = urlparse(dsn)
        return {
            "host": u.hostname, "port": u.port or 3306,
            "database": (u.path or "/").lstrip("/"),
            "user": u.username, "password": u.password or "", "source": "WIND_DSN",
        }
    if os.environ.get("WIND_HOST"):
        return {
            "host": os.environ["WIND_HOST"],
            "port": int(os.environ.get("WIND_PORT", "3306")),
            "database": os.environ["WIND_DB"],
            "user": os.environ["WIND_USER"],
            "password": os.environ.get("WIND_PASSWORD", ""),
            "source": "环境变量",
        }
    doc = parse_doc_conn()
    if doc:
        return doc
    sys.exit("未找到数据库凭据：请设置 WIND_DSN 或把凭据文档放到约定路径")


def connect(cfg):
    return pymysql.connect(
        host=cfg["host"], port=cfg["port"], user=cfg["user"],
        password=cfg["password"], database=cfg["database"],
        charset="utf8mb4", connect_timeout=15, read_timeout=180,
        cursorclass=pymysql.cursors.Cursor,
    )


def query(conn, sql, args=None):
    with conn.cursor() as cur:
        cur.execute(sql, args or ())
        return cur.fetchall()


def latest_trade_dt(conn, codes):
    placeholders = ",".join(["%s"] * len(codes))
    rows = query(
        conn,
        f"SELECT S_INFO_WINDCODE, MAX(TRADE_DT) FROM aindexeodprices "
        f"WHERE S_INFO_WINDCODE IN ({placeholders}) GROUP BY S_INFO_WINDCODE",
        codes,
    )
    return {code: d for code, d in rows}


def fetch_index_history(conn, code, start, end):
    rows = query(
        conn,
        "SELECT TRADE_DT, S_DQ_CLOSE FROM aindexeodprices "
        "WHERE S_INFO_WINDCODE=%s AND TRADE_DT>=%s AND TRADE_DT<=%s "
        "ORDER BY TRADE_DT",
        (code, start, end),
    )
    out = []
    for d, c in rows:
        if c is None:
            continue
        out.append([str(d), float(c)])
    return out


def dividend_column(conn):
    rows = query(
        conn,
        "SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS "
        "WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='aindexvaluation' "
        "AND (COLUMN_NAME LIKE '%%DIVIDEND%%' OR COLUMN_NAME LIKE '%%YIELD%%')",
    )
    cols = [r[0] for r in rows]
    for prefer in ("S_VAL_DIVIDEND_YIELD", "DIVIDEND_YIELD"):
        if prefer in cols:
            return prefer
    return cols[0] if cols else None


def fetch_dividends(conn, codes, col):
    placeholders = ",".join(["%s"] * len(codes))
    rows = query(
        conn,
        f"SELECT S_INFO_WINDCODE, MAX(TRADE_DT) FROM aindexvaluation "
        f"WHERE S_INFO_WINDCODE IN ({placeholders}) GROUP BY S_INFO_WINDCODE",
        codes,
    )
    latest = {c: d for c, d in rows}
    out = {}
    for code, d in latest.items():
        r = query(
            conn,
            f"SELECT {col} FROM aindexvaluation WHERE S_INFO_WINDCODE=%s AND TRADE_DT=%s",
            (code, d),
        )
        if r and r[0][0] is not None:
            out[code] = [d, float(r[0][0])]
    return out


def fetch_curve(conn):
    """取最近一个交易日的国债收益率曲线关键期限点。

    cbondcurvecnbd 上做 MAX(TRADE_DT) 聚合或 DISTINCT 曲线名都会触发全表扫描超时
    （ISSUES-5），因此直接按固定曲线名 + 小时间窗倒序取回，再在本地挑最新日与目标期限。
    """
    terms = {float(t): t for t in CURVE_TERMS}
    for name, days in (("中债国债收益率曲线", 40), ("中债国债收益率曲线", 120)):
        since = (dt.date.today() - dt.timedelta(days=days)).strftime("%Y%m%d")
        try:
            rows = query(
                conn,
                "SELECT TRADE_DT, B_ANAL_CURVETERM, B_ANAL_YIELD FROM cbondcurvecnbd "
                "WHERE B_ANAL_CURVENAME=%s AND TRADE_DT>=%s "
                "ORDER BY TRADE_DT DESC LIMIT 1500",
                (name, since),
            )
        except Exception as exc:  # 连接被服务端掐断时重连一次再试
            print(f"  曲线查询失败（{exc}），重连后重试")
            conn.ping(reconnect=True)
            rows = query(
                conn,
                "SELECT TRADE_DT, B_ANAL_CURVETERM, B_ANAL_YIELD FROM cbondcurvecnbd "
                "WHERE B_ANAL_CURVENAME=%s AND TRADE_DT>=%s "
                "ORDER BY TRADE_DT DESC LIMIT 1500",
                (name, since),
            )
        if not rows:
            continue
        latest = max(str(r[0]) for r in rows)
        by_term = {}
        for d, term, y in rows:
            if str(d) != latest or y is None:
                continue
            try:
                term_f = float(term)
            except (TypeError, ValueError):
                continue
            for target in terms:
                if abs(term_f - target) < 1e-9 and target not in by_term:
                    by_term[target] = float(y) / 100.0
        points = [[t, by_term[t]] for t in sorted(by_term)]
        if len(points) >= 6:
            return {"date": latest, "points": points, "name": name}
    return None


def realized_vol(series, window=252):
    if len(series) < 3:
        return None
    tail = series[-window - 1:]
    import math
    s, n = 0.0, 0
    for i in range(1, len(tail)):
        p0, p1 = tail[i - 1][1], tail[i][1]
        if p0 > 0 and p1 > 0:
            r = math.log(p1 / p0)
            s += r * r
            n += 1
    return math.sqrt(s / n * 252) if n else None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry", action="store_true", help="只探测连通性与最新交易日")
    args = ap.parse_args()

    cfg = connection_params()
    print(f"凭据来源：{cfg['source']} · {cfg['host']}:{cfg['port']}/{cfg['database']}")
    conn = connect(cfg)
    try:
        ver = query(conn, "SELECT VERSION()")[0][0]
        print("连接成功 · MySQL", ver)
        latest = latest_trade_dt(conn, INDICES)
        for code in INDICES:
            print(f"  {code} 最新交易日 {latest.get(code, '—')}")
        col = dividend_column(conn)
        print("股息率列：", col or "未找到")
        if args.dry:
            return

        os.makedirs(CACHE, exist_ok=True)
        payload = {
            "fetchedAt": dt.datetime.now().isoformat(timespec="seconds"),
            "indices": {},
            "dividends": {},
            "curve": None,
        }
        for code in INDICES:
            last = latest.get(code)
            if not last:
                print(f"  跳过 {code}：无数据")
                continue
            hist = fetch_index_history(conn, code, HIST_START, last)
            crisis = fetch_index_history(conn, code, CRISIS_START, CRISIS_END)
            merged = {d: p for d, p in crisis}
            merged.update({d: p for d, p in hist})
            series = [[d, merged[d]] for d in sorted(merged)]
            payload["indices"][code] = series
            print(f"  {code}: {len(series)} 条（危机补段 {len(crisis)} 条），末值 {series[-1][0]} {series[-1][1]:.4f}")

        if col:
            payload["dividends"] = fetch_dividends(conn, INDICES, col)
            print("  股息率：", {k: v[1] for k, v in payload["dividends"].items()})

        payload["curve"] = fetch_curve(conn)
        if payload["curve"]:
            print(f"  国债曲线 {payload['curve']['date']}：{len(payload['curve']['points'])} 个期限点")
        else:
            print("  警告：国债曲线未取到")

        for code, series in payload["indices"].items():
            payload.setdefault("vol", {})[code] = realized_vol(series)

        with open(OUT, "w", encoding="utf-8") as f:
            json.dump(payload, f, ensure_ascii=False)
        print(f"写入 {OUT}")
    finally:
        conn.close()


if __name__ == "__main__":
    main()
