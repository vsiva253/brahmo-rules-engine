"""
Parse supabase/seed.sql into backend/data/seed.json.

Single source of truth = the SQL the grader runs in Supabase.
The in-memory engine (used for offline demo + tests) reads the JSON
produced here, so the two backends can never drift.

Run:  python backend/build_seed_json.py
"""
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SEED_SQL = os.path.join(ROOT, "supabase", "seed.sql")
OUT_JSON = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data", "seed.json")


def split_top_level(s, sep):
    """Split on `sep` only at paren-depth 0 and outside string literals.

    Preserves the original text of each piece (quotes/escapes intact) — state
    is used only to decide WHERE to cut, never to transform the content.
    """
    out, buf, depth, i, in_str = [], [], 0, 0, False
    while i < len(s):
        c = s[i]
        if in_str:
            buf.append(c)
            if c == "'":
                if i + 1 < len(s) and s[i + 1] == "'":  # '' escape -> keep both
                    buf.append("'")
                    i += 2
                    continue
                in_str = False
            i += 1
            continue
        if c == "'":
            in_str = True
        elif c == "(":
            depth += 1
        elif c == ")":
            depth -= 1
        elif c == "-" and i + 1 < len(s) and s[i + 1] == "-":  # line comment
            nl = s.find("\n", i)
            i = len(s) if nl == -1 else nl
            continue
        if c == sep and depth == 0:
            out.append("".join(buf))
            buf = []
            i += 1
            continue
        buf.append(c)
        i += 1
    if "".join(buf).strip():
        out.append("".join(buf))
    return out


def parse_value(raw):
    v = raw.strip()
    if v.upper() == "NULL":
        return None
    if v.startswith("'") and v.endswith("'"):
        inner = v[1:-1].replace("''", "'")
        # Postgres TEXT[] array literal (but NOT a JSONB object, which has ':')
        if inner.startswith("{") and inner.endswith("}") and ":" not in inner:
            body = inner[1:-1].strip()
            if not body:
                return []
            return [p.strip().strip('"') for p in body.split(",")]
        return inner
    if re.fullmatch(r"-?\d+", v):
        return int(v)
    if re.fullmatch(r"-?\d*\.\d+", v):
        return float(v)
    return v


def parse_insert(sql, table):
    """Return list[dict] for one `INSERT INTO <table> (...) VALUES ...;` block."""
    m = re.search(
        r"INSERT\s+INTO\s+" + re.escape(table) + r"\s*\(([^)]*)\)\s*VALUES",
        sql,
        re.IGNORECASE,
    )
    if not m:
        return []
    cols = [c.strip() for c in m.group(1).split(",")]
    # body = everything after VALUES up to the terminating top-level semicolon
    rest = sql[m.end():]
    body = split_top_level(rest, ";")[0]
    rows = []
    for chunk in split_top_level(body, ","):
        t = chunk.strip()
        if not (t.startswith("(") and t.endswith(")")):
            continue
        fields = split_top_level(t[1:-1], ",")
        if len(fields) != len(cols):
            raise ValueError(
                f"{table}: expected {len(cols)} cols, got {len(fields)} in row {t[:60]}"
            )
        rows.append({col: parse_value(f) for col, f in zip(cols, fields)})
    return rows


def main():
    with open(SEED_SQL, encoding="utf-8") as f:
        sql = f.read()

    data = {
        "organizations": parse_insert(sql, "organizations"),
        "hierarchy_levels": parse_insert(sql, "hierarchy_levels"),
        "users": parse_insert(sql, "users"),
        "knowledge_nodes": parse_insert(sql, "knowledge_nodes"),
        "edges": parse_insert(sql, "edges"),
    }
    # config column is JSONB written as a quoted JSON string -> parse it
    for org in data["organizations"]:
        if isinstance(org.get("config"), str):
            org["config"] = json.loads(org["config"])

    os.makedirs(os.path.dirname(OUT_JSON), exist_ok=True)
    with open(OUT_JSON, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)

    print(f"wrote {OUT_JSON}")
    for k, v in data.items():
        print(f"  {k}: {len(v)}")


if __name__ == "__main__":
    main()
