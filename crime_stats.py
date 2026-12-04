# -*- coding: utf-8 -*-
# SANTI NEXUS - Pipeline de datos oficiales SESNSP/RNID (incidencia delictiva)
import zipfile, io, os, glob, json, sys
import pandas as pd

def find_source():
    cwd = os.getcwd()
    home = os.path.expanduser("~")
    dl = os.path.join(home, "Downloads")
    pats = ["RNID*Estatal*oct2026*.zip","RNID*Estatal*2026*.zip","RNID*.zip","RNID*Estatal*2026*.xlsx","RNID*.xlsx"]
    for base in [cwd, dl]:
        for pat in pats:
            c = sorted(glob.glob(os.path.join(base, pat)))
            if c: return c[-1]
    return None

def load_df(src):
    if src.lower().endswith(".zip"):
        z = zipfile.ZipFile(src)
        name = [n for n in z.namelist() if n.lower().endswith((".csv",".xlsx",".xls"))][0]
        data = z.read(name)
    else:
        name = src; data = open(src,"rb").read()
    if name.lower().endswith(".csv"):
        try: return pd.read_csv(io.BytesIO(data), encoding="utf-8")
        except Exception: return pd.read_csv(io.BytesIO(data), encoding="latin-1")
    return pd.read_excel(io.BytesIO(data))

def build(df):
    meses = [m for m in ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"] if m in df.columns]
    for m in meses: df[m] = pd.to_numeric(df[m], errors="coerce").fillna(0)
    df["_tot"] = df[meses].sum(axis=1)
    T = df["Tipo de delito"].astype(str)
    S = df["Subtipo de delito"].astype(str)
    def s(mask, m2=None):
        d = df[mask]
        return int(d["_tot"].sum()) if m2 is None else int(d.loc[m2(d), "_tot"].sum())
    def crimes(mask):
        Td = df["Tipo de delito"].astype(str); Sd = df["Subtipo de delito"].astype(str)
        return {
            "homicidio_doloso": int(df.loc[mask & Sd.eq("Homicidio doloso"),"_tot"].sum()),
            "feminicidio": int(df.loc[mask & Td.eq("Feminicidio"),"_tot"].sum()),
            "extorsion": int(df.loc[mask & Td.eq("Extorsión"),"_tot"].sum()),
            "secuestro": int(df.loc[mask & Td.eq("Secuestro"),"_tot"].sum()),
            "robo_total": int(df.loc[mask & Td.eq("Robo"),"_tot"].sum()),
            "robo_vehiculo": int(df.loc[mask & Sd.str.startswith("Robo de vehículo automotor"),"_tot"].sum()),
            "narcomenudeo": int(df.loc[mask & Td.eq("Narcomenudeo"),"_tot"].sum()),
            "violencia_familiar": int(df.loc[mask & Td.eq("Violencia familiar"),"_tot"].sum()),
            "violacion": int(df.loc[mask & Td.eq("Violación"),"_tot"].sum()),
            "lesiones_dolosas": int(df.loc[mask & Sd.eq("Lesiones dolosas"),"_tot"].sum()),
        }
    all_mask = pd.Series(True, index=df.index)
    con_datos = [m for m in meses if df[m].sum() > 0]
    periodo = ("enero-" + con_datos[-1].lower() + " 2026") if con_datos else "2026"
    estados = {}
    for ent in sorted(df["Entidad"].dropna().astype(str).unique()):
        estados[ent] = crimes(df["Entidad"].astype(str).eq(ent))
    return {
        "fuente": "SESNSP - Registro Nacional de Incidencia Delictiva (RNID)",
        "periodo": periodo,
        "nacional": crimes(all_mask),
        "estados": estados,
    }

if __name__ == "__main__":
    src = find_source()
    if not src:
        print(json.dumps({"error":"archivo_no_encontrado"})); sys.exit(0)
    try:
        out = build(load_df(src))
        out["archivo"] = os.path.basename(src)
        print(json.dumps(out, ensure_ascii=False))
    except Exception as e:
        print(json.dumps({"error": str(e)[:200]}))
