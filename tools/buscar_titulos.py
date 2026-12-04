#!/usr/bin/env python3
"""Histórico REAL de títulos dos jogadores (estante de troféus da ficha do jogador e soma na ficha do time).

Fontes (nesta ordem):
  LoL  1. Leaguepedia (API cargo de lol.fandom.com: TournamentResults + TournamentPlayers + Tournaments)
          Mundial, MSI, First Stand, EWC, ligas nacionais (LCK, LPL, LEC, LCS, CBLOL, LTA, LCP, PCS, VCS...) e IEM/KeSPA/Demacia.
       2. BrasLOL (src/data/lolx.json -> rtit), para quem a Leaguepedia não trouxe.
  Outros jogos (CS2, VALORANT, Dota 2, Free Fire, R6, EA FC, Wild Rift):
       1. elencos campeões já gravados na história real do jogo (src/data/hist*.json, campo "r")
       2. Liquipedia (API oficial, só action=query, 1 pedido a cada 5 s, gzip, User-Agent genérico):
          acha a página de cada torneio da história real e lê o elenco do campeão (TeamCard).
          O que vier fica guardado em entrada/titulos_elencos_campeoes.json (rodar de novo não repete pedidos).

Grava src/data/titulos_jogadores.json só com os jogadores que existem no jogo (lol.json, outros.json, elencos.json):
  { "_fontes": {...}, "lol": { "<nick normalizado>": { "n": "Faker", "t": [[2013, "Mundial", "Worlds 2013", "SK Telecom T1"], ...] } } }
Relatório em entrada/titulos_relatorio.txt.

Uso:
  python tools/buscar_titulos.py                 (todos os jogos)
  python tools/buscar_titulos.py lol cs2         (só alguns)
  Opções: --sem-rede (usa só o que já está em cache/arquivos)  --refazer (ignora o cache)
Downloads brutos ficam numa pasta temporária própria (%TEMP%/esportsceo_titulos_cache) e são conferidos antes de usar.
"""
import gzip, json, os, re, sys, tempfile, time, unicodedata, urllib.parse, urllib.request
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
DADOS = RAIZ / 'src' / 'data'
ENTRADA = RAIZ / 'entrada'
CACHE = Path(tempfile.gettempdir()) / 'esportsceo_titulos_cache'
SAIDA = DADOS / 'titulos_jogadores.json'
ROSTERS = ENTRADA / 'titulos_elencos_campeoes.json'
RELAT = ENTRADA / 'titulos_relatorio.txt'
UA = 'EsportsCEO-fan-tool/1.0 (offline hobby project)'
ANO_MAX = 2026
JOGOS = ['lol', 'cs2', 'valorant', 'dota2', 'ff', 'r6', 'fifa', 'wr']
HIST = {'lol': 'hist_lol', 'cs2': 'hist', 'valorant': 'hist_val', 'dota2': 'hist_dota', 'ff': 'hist_ff', 'r6': 'hist_r6', 'fifa': 'hist_fifa', 'wr': 'hist_wr'}
WIKI = {'cs2': 'counterstrike', 'valorant': 'valorant', 'dota2': 'dota2', 'ff': 'freefire', 'r6': 'rainbowsix', 'fifa': 'easportsfc', 'wr': 'wildrift'}

ARGS = [a for a in sys.argv[1:] if not a.startswith('--')]
SEM_REDE = '--sem-rede' in sys.argv
REFAZER = '--refazer' in sys.argv
LOG = []
def log(*x):
    s = ' '.join(str(i) for i in x); print(s, flush=True); LOG.append(s)

def norm(x):
    x = unicodedata.normalize('NFD', str(x))
    x = ''.join(c for c in x if unicodedata.category(c) != 'Mn')
    return re.sub(r'[^a-z0-9]', '', x.lower())
def base(x):
    return norm(re.sub(r'\b(team|e-?sports?|gaming|club|clan|gg)\b', '', str(x), flags=re.I))

# ---------------------------------------------------------------- rede (com cache e espera)
_ultimo = {}
def get_json(url, espera, chave, _tent=0):
    CACHE.mkdir(parents=True, exist_ok=True)
    arq = CACHE / (re.sub(r'[^a-zA-Z0-9]+', '_', chave)[:150] + '.json')
    if arq.exists() and not REFAZER:
        try: return json.loads(arq.read_text(encoding='utf-8'))
        except Exception: pass
    if SEM_REDE: return None
    host = urllib.parse.urlparse(url).netloc
    w = _ultimo.get(host, 0) + espera - time.time()
    if w > 0: time.sleep(w)
    req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept-Encoding': 'gzip'})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            raw = r.read()
            if r.headers.get('Content-Encoding') == 'gzip': raw = gzip.decompress(raw)
    except Exception as e:
        _ultimo[host] = time.time()
        log('  ! falhou', url[:120], e)
        if 'Rate' in str(e) or '429' in str(e): raise SystemExit('Limite de pedidos atingido: parando sem insistir.')
        return None
    _ultimo[host] = time.time()
    if len(raw) > 30_000_000: return None  # dado estranho: ignora
    try: d = json.loads(raw.decode('utf-8'))
    except Exception: return None
    if not isinstance(d, dict): return None
    if 'error' in d:
        if d['error'].get('code') == 'ratelimited' and _tent < 6:
            log(f'  (limite de pedidos da Leaguepedia: esperando {45 * (_tent + 1)} s)'); time.sleep(45 * (_tent + 1))
            return get_json(url, espera, chave, _tent + 1)
        log('  ! erro da API', str(d['error'])[:200]); return None
    arq.write_text(json.dumps(d, ensure_ascii=False), encoding='utf-8')
    return d

# ---------------------------------------------------------------- jogadores do jogo
def jogadores_do_jogo():
    """{jogo: {nick normalizado: (nick, nome real ou None)}}"""
    out = {g: {} for g in JOGOS}
    lol = json.loads((DADOS / 'lol.json').read_text(encoding='utf-8'))
    outros = json.loads((DADOS / 'outros.json').read_text(encoding='utf-8'))
    elencos = json.loads((DADOS / 'elencos.json').read_text(encoding='utf-8'))
    def add(g, p):
        if not p or not p[0]: return
        nick = str(p[0]); nome = p[4] if len(p) > 4 and p[4] else None
        k = norm(nick)
        if not k: return
        if k not in out[g] or (nome and not out[g][k][1]): out[g][k] = (nick, nome)
    for L in lol['leagues'].values():
        for t in L.get('t1', []) + L.get('t2', []):
            for p in t.get('p') or []: add('lol', p)
    for g, d in outros.items():
        if g not in out: continue
        for L in d['leagues'].values():
            for t in L.get('t1', []) + L.get('t2', []):
                for p in t.get('p') or []: add(g, p)
    for g, times in elencos.items():
        if g not in out: continue
        for lst in times.values():
            for p in lst or []: add(g, p)
    return out

# ---------------------------------------------------------------- LoL: Leaguepedia
LIGAS_LOL = {
    'World Championship': 'Mundial', 'Mid-Season Invitational': 'MSI', 'First Stand': 'First Stand', 'Esports World Cup': 'EWC',
    'LoL Champions Korea': 'Liga', 'LoL The Champions': 'Liga', 'Tencent LoL Pro League': 'Liga', 'LoL EMEA Championship': 'Liga',
    'Europe League Championship Series': 'Liga', 'League of Legends Championship Series': 'Liga', 'North America League Championship Series': 'Liga',
    'Circuit Brazilian League of Legends': 'Liga', 'League of Legends Championship of The Americas': 'Liga',
    'League of Legends Championship of The Americas North': 'Liga', 'League of Legends Championship of The Americas South': 'Liga',
    'League of Legends Championship Pacific': 'Liga', 'Pacific Championship Series': 'Liga', 'LoL Master Series': 'Liga',
    'Vietnam Championship Series': 'Liga', 'LoL Japan League': 'Liga', 'Liga Latinoamerica': 'Liga', 'Turkish Championship League': 'Liga',
    'LoL Continental League': 'Liga', 'Oceanic Pro League': 'Liga', 'LoL Circuit Oceania': 'Liga',
    'Intel Extreme Masters': 'Torneio', 'KeSPA Cup': 'Torneio', 'Demacia Cup': 'Torneio',
}
SIGLA_LOL = {'LoL Champions Korea': 'LCK', 'LoL The Champions': 'Champions', 'Tencent LoL Pro League': 'LPL', 'LoL EMEA Championship': 'LEC',
             'Europe League Championship Series': 'EU LCS', 'League of Legends Championship Series': 'LCS', 'North America League Championship Series': 'NA LCS',
             'Circuit Brazilian League of Legends': 'CBLOL', 'League of Legends Championship of The Americas': 'LTA',
             'League of Legends Championship of The Americas North': 'LTA Norte', 'League of Legends Championship of The Americas South': 'LTA Sul',
             'League of Legends Championship Pacific': 'LCP', 'Pacific Championship Series': 'PCS', 'LoL Master Series': 'LMS',
             'Vietnam Championship Series': 'VCS', 'LoL Japan League': 'LJL', 'Liga Latinoamerica': 'LLA', 'Turkish Championship League': 'TCL',
             'LoL Continental League': 'LCL', 'Oceanic Pro League': 'OPL', 'LoL Circuit Oceania': 'LCO'}
NAO_JOGADOR = re.compile(r'coach|analyst|manager|owner|staff|director|strateg|psych|translator', re.I)

def cargo(chave, **p):
    url = 'https://lol.fandom.com/api.php?' + urllib.parse.urlencode({'action': 'cargoquery', 'format': 'json', **p})
    return get_json(url, 8.0, 'lp_' + chave)

def leaguepedia():
    """lista de (ano, tp, nome do torneio, time, link do jogador, nome exibido)"""
    ligas = ' OR '.join(f"T.League='{l}'" for l in LIGAS_LOL)
    torneios, off = [], 0
    while True:
        d = cargo(f'tor_{off}', tables='Tournaments=T', fields='T.Name=Name,T.OverviewPage=Page,T.League=League,T.Year=Year,T.Split=Split,T.IsPlayoffs=PO',
                  where=f"T.IsQualifier=0 AND T.TournamentLevel='Primary' AND ({ligas})", limit='500', offset=str(off), order_by='T.OverviewPage')
        if not d: break
        rows = [x['title'] for x in d.get('cargoquery', [])]
        torneios += rows
        if len(rows) < 500: break
        off += 500
    log(f'  Leaguepedia: {len(torneios)} torneios das ligas escolhidas')
    # quais páginas contam como título: playoffs; ou o torneio inteiro quando não há página de playoffs no mesmo split
    grupos = {}
    for t in torneios:
        if re.search(r'Regional Finals|Gauntlet|Selection|Qualif|Promotion|Expansion', t['Name'], re.I): continue
        m = re.search(r'(20[1-3]\d)', t['Name'])
        try: a = int(m.group(1)) if m else int(t['Year'])
        except Exception: continue
        if a > ANO_MAX: continue
        grupos.setdefault((t['League'], a, t['Split'] or ''), []).append(t)
    vale = {}
    for (lg, a, sp), lst in grupos.items():
        po = [t for t in lst if t['PO'] == '1' and not re.search(r'Play-?In|Road to MSI|Qualif', t['Name'], re.I)]
        if po and LIGAS_LOL[lg] == 'Liga': esc = po + [t for t in lst if re.search(r'\bCup\b', t['Name']) and t['PO'] != '1']
        elif po: esc = po
        else:
            if lg.startswith('League of Legends Championship of The Americas ') : continue  # fase regular do LTA Norte/Sul
            esc = [t for t in lst if not re.search(r'Play-?In|Rounds|Regular|Group|Swiss|Qualif', t['Name'], re.I)]
        for t in esc: vale[t['Page']] = (a, LIGAS_LOL[lg], re.sub(r'\s+(Main Event|Playoffs|Knockout Stage|Finals)$', '', t['Name']), lg)
    log(f'  Leaguepedia: {len(vale)} torneios contam como título')
    out, vistos = [], set()
    # o elenco fica na página do torneio (OverviewPage) ou numa subpágina indicada em RosterPage (ex.: Worlds/Main Event)
    for modo, campo in (('camp', 'TR.OverviewPage'), ('campR', 'TR.RosterPage')):
        off = 0
        while True:
            d = cargo(f'{modo}_{off}', tables='TournamentResults=TR,TournamentPlayers=TP,Tournaments=T',
                      join_on=f'{campo}=TP.OverviewPage,{campo}=T.OverviewPage',
                      fields=f'{campo}=Page,TR.Team=Team,TP.Player=Player,TP.Link=Link,TP.Role=Role',
                      where=f"TR.Place='1' AND TR.Team=TP.Team AND T.IsQualifier=0 AND T.TournamentLevel='Primary' AND ({ligas})",
                      limit='500', offset=str(off), order_by=f'{campo},TP.Player')
            if not d: break
            rows = [x['title'] for x in d.get('cargoquery', [])]
            for r in rows:
                v = vale.get(r.get('Page'))
                if not v or NAO_JOGADOR.search(r.get('Role') or ''): continue
                k = (r.get('Page'), r.get('Link') or r.get('Player'))
                if k in vistos: continue
                vistos.add(k)
                out.append((v[0], v[1], v[2], r.get('Team') or '', r.get('Link') or r.get('Player') or '', r.get('Player') or ''))
            if len(rows) < 500: break
            off += 500
    log(f'  Leaguepedia: {len(out)} linhas (jogador campeão)')
    return out

def disamb(link):
    """'Shine (Shin Dong-wook)' -> ('Shine', 'Shin Dong-wook')"""
    m = re.match(r'^(.*?)\s*\((.+)\)\s*$', link)
    return (m.group(1), m.group(2)) if m else (link, None)

def mesmo_nome(a, b):
    if not a or not b: return False
    ta = sorted(norm(x) for x in re.split(r'[\s\-]+', a) if x); tb = sorted(norm(x) for x in re.split(r'[\s\-]+', b) if x)
    return ''.join(ta) == ''.join(tb) or norm(a) == norm(b)

def titulos_lol(jog):
    res, fonte = {}, {}
    linhas = [] if SEM_REDE and not CACHE.exists() else leaguepedia()
    pessoas = {}  # nick normalizado -> {desambiguação: [títulos]}
    for a, tp, nome, time_, link, _ in linhas:
        nick, rn = disamb(link)
        k = norm(nick)
        if k not in jog: continue
        pessoas.setdefault(k, {}).setdefault(rn, set()).add((a, tp, nome, time_))
    for k, ps in pessoas.items():
        nick, nome_real = jog[k]
        tl = None
        if len(ps) == 1:
            rn = next(iter(ps))
            # nome real diferente: aceita se pelo menos o sobrenome bate (romanizações variam)
            if rn is None or not nome_real or mesmo_nome(rn, nome_real) or norm(rn.split()[0]) == norm(nome_real.split()[0]): tl = ps[rn]
        else:
            rn = next((x for x in ps if x and mesmo_nome(x, nome_real)), None)
            tl = ps[rn] if rn else ps.get(None)
        if not tl: continue
        res[k] = {'n': nick, 't': sorted(tl, key=lambda x: (x[0], x[2]))}
        fonte[k] = 'Leaguepedia'
    # BrasLOL (lolx.rtit) para quem ficou de fora
    lolx = json.loads((DADOS / 'lolx.json').read_text(encoding='utf-8'))
    PT = {'w': 'Mundial', 'm': 'MSI', 'f': 'First Stand', 'e': 'EWC', 'l': 'Liga', 'c': 'Torneio'}
    for nick, lst in lolx.get('rtit', {}).items():
        k = norm(nick)
        if k not in jog or k in res: continue
        tl = [(int(a), PT.get(c, 'Torneio'), (n if c in 'lc' else f'{n} {a}'), '') for a, c, n in lst]
        if tl: res[k] = {'n': jog[k][0], 't': sorted(tl)}; fonte[k] = 'BrasLOL'
    return res, fonte

# ---------------------------------------------------------------- outros jogos: história real + Liquipedia
def liqui(g, chave, **p):
    url = f'https://liquipedia.net/{WIKI[g]}/api.php?' + urllib.parse.urlencode({'format': 'json', **p})
    return get_json(url, 5.0, f'lq_{g}_{chave}')

ALIAS_TIME = {'Spirit': 'Team Spirit', 'NAVI': 'Natus Vincere', 'NiP': 'Ninjas in Pyjamas', 'mousesports': 'MOUZ', 'Falcons': 'Team Falcons',
              'Liquid': 'Team Liquid', 'Envy': 'Team Envy', 'ENVY': 'Team Envy', 'LOUD': 'LOUD', 'PSG.LGD': 'PSG.LGD', 'G2': 'G2 Esports'}

def mesmo_time(a, b):
    a2, b2 = ALIAS_TIME.get(a, a), ALIAS_TIME.get(b, b)
    for x, y in ((a, b), (a2, b2), (a, b2), (a2, b)):
        if norm(x) == norm(y) or (base(x) and base(x) == base(y)): return True
    bx, by = base(a2), base(b2)
    return len(bx) >= 4 and len(by) >= 4 and (bx in by or by in bx)

def elenco_no_texto(txt, campeao):
    """lê o elenco do campeão nos TeamCard/Opponent do wikitexto"""
    blocos = re.split(r'\{\{\s*(?:TeamCard|TeamCard2|Opponent)\s*(?=\n?\s*\|)', txt)
    for b in blocos[1:]:
        m = re.search(r'\|\s*team\s*=\s*([^\n|}]+)', b) or re.match(r'\s*\|\s*([^\n|}=]+?)\s*(?:\||\n)', b)
        if not m: continue
        nome = re.sub(r'\[\[|\]\]', '', m.group(1)).strip()
        if not mesmo_time(nome, campeao): continue
        b = re.split(r'\|\s*(?:inotes|notes|qualifier)\s*=', b)[0]
        ps = re.findall(r'\|\s*p(\d)\s*=\s*([^\n|}]+)', b)
        nomes = [re.sub(r'\[\[|\]\]', '', n).strip() for i, n in sorted(ps, key=lambda x: int(x[0]))]
        if not nomes:
            nomes = []
            for corpo in re.findall(r'\{\{\s*Person\s*\|([^{}]*)\}\}', b):
                ps2 = [x.strip() for x in corpo.split('|')]
                kv = dict(x.split('=', 1) for x in ps2 if '=' in x)
                if re.search(r'coach|analyst|manager', kv.get('role', ''), re.I): continue
                pos = [x for x in ps2 if x and '=' not in x]
                nm = pos[0] if pos else kv.get('name') or kv.get('link')
                if nm: nomes.append(nm.strip())
        nomes = [n for n in nomes if n and len(n) <= 30]
        if len(nomes) >= 1: return nomes[:7]
    return None

def busca_torneio(g, nome, ano, campeao):
    d = liqui(g, 'busca_' + nome, action='query', generator='search', gsrsearch=nome, gsrlimit='4', gsrnamespace='0',
              prop='revisions', rvprop='content', rvslots='main', redirects='1')
    if not d: return None, None
    pgs = sorted(d.get('query', {}).get('pages', {}).values(), key=lambda p: p.get('index', 99))
    for p in pgs:
        tt = p.get('title', '')
        if str(ano) in nome and str(ano) not in tt and '/' not in tt: continue
        ms = re.search(r'(Season|Stage) (\d+)', nome)
        if ms and ms.group(1) in tt and not re.search(ms.group(1) + ' ' + ms.group(2) + r'(?!\d)', tt): continue
        try: txt = p['revisions'][0]['slots']['main']['*']
        except Exception: continue
        if not isinstance(txt, str) or len(txt) > 3_000_000: continue
        r = elenco_no_texto(txt, campeao)
        if r: return r, tt
    return None, (pgs[0].get('title') if pgs else None)

# quando a busca não acha: lista as páginas com um prefixo conhecido e escolhe a que tem todas as palavras do nome
PREFIXOS = {
    'valorant': ['VCT/{a}', 'VALORANT Champions Tour/{a}', 'VALORANT Masters/{a}', 'VALORANT Champions/{a}'],
    'r6': ['Six Major/{a}', 'BLAST Major/{a}', 'BLAST R6 Major/{a}', 'Six Invitational/{a}', 'Esports World Cup/{a}'],
    'cs2': ['Intel Extreme Masters/{a}', 'ESL One/Cologne', 'BLAST/Premier/{a}', 'ESL/Pro League', 'DreamHack/{a}'],
    'dota2': ['The International/{a}', 'DreamLeague/Season', 'PGL/Wallachia', 'ESL One', 'BetBoom Dacha', 'Riyadh Masters/{a}', 'FISSURE', 'BLAST/SLAM', 'Esports World Cup/{a}'],
    'ff': ['Free Fire World Series/{a}', 'FFWS', 'Liga Brasileira de Free Fire', 'Esports World Cup/{a}'],
    'wr': ['Wild Rift League/{a}', 'Icons Global Championship/{a}', 'Horizon Cup/{a}', 'Esports World Cup/{a}'],
}
GENERICAS = {'vct', 'six', 'major', 'blast', 'r6', 'the', 'esports', 'world', 'cup', 'of', 'de', 'season', 'premier', 'iem', 'esl', 'pgl', 'one', 'dota', '2'}
def busca_por_prefixo(g, nome, ano, campeao):
    pal = [w for w in re.findall(r'[a-z0-9]+', unicodedata.normalize('NFD', nome.lower())) if w != str(ano) and w not in GENERICAS]
    cand = []
    for pf in PREFIXOS.get(g, []):
        pf = pf.format(a=ano)
        d = liqui(g, 'pref_' + pf, action='query', list='allpages', apprefix=pf, aplimit='500', apnamespace='0', apfilterredir='nonredirects')
        for x in (d or {}).get('query', {}).get('allpages', []):
            tt = x.get('title', '')
            if str(ano) in nome and str(ano) not in tt: continue
            pt = set(re.findall(r'[a-z0-9]+', unicodedata.normalize('NFD', tt.lower())))
            if all(w in pt for w in pal): cand.append(tt)
    for tt in sorted(set(cand), key=len)[:3]:
        d = liqui(g, 'pag_' + tt, action='query', titles=tt, prop='revisions', rvprop='content', rvslots='main', redirects='1')
        for p in (d or {}).get('query', {}).get('pages', {}).values():
            try: txt = p['revisions'][0]['slots']['main']['*']
            except Exception: continue
            if isinstance(txt, str) and len(txt) < 3_000_000:
                r = elenco_no_texto(txt, campeao)
                if r: return r, tt
    return None, (cand[0] if cand else None)

def titulos_outro(g, jog, rosters):
    h = json.loads((DADOS / f'{HIST[g]}.json').read_text(encoding='utf-8')).get(g)
    if not h: return {}, {}
    res, fonte, falta = {}, {}, []
    rg = rosters.setdefault(g, {})
    for t in h['torneios']:
        if t.get('a', 0) > ANO_MAX: continue
        r, src = t.get('r'), 'história real do jogo'
        if g == 'fifa' and not r: r = [t['c']]
        if not r and t['n'] in rg: r, src = rg[t['n']].get('r'), 'Liquipedia'
        if not r and g in WIKI and not SEM_REDE and (t['n'] not in rg or not rg[t['n']].get('prefixo')):
            r, pag = busca_torneio(g, t['n'], t['a'], t['c'])  # já pesquisado: vem do cache, sem pedido novo
            if not r: r, pag = busca_por_prefixo(g, t['n'], t['a'], t['c'])
            rg[t['n']] = {'r': r, 'pagina': pag, 'prefixo': True}
            ROSTERS.write_text(json.dumps(rosters, ensure_ascii=False, indent=1), encoding='utf-8')
            src = 'Liquipedia'
            log(f"    {g} {t['n']}: {'elenco ' + ', '.join(r) if r else 'elenco do campeão não achado'}{' (' + pag + ')' if pag else ''}")
        if not r: falta.append(t['n']); continue
        for n in r:
            k = norm(n)
            if k not in jog: continue
            x = res.setdefault(k, {'n': jog[k][0], 't': set()})
            x['t'].add((t['a'], t['tp'], t['n'], t['c'] if g != 'fifa' or t['tp'] in ('Clubes',) else (t['c'] if t['tp'] == 'Nações' else '')))
            fonte.setdefault(k, set()).add(src)
    for k in res: res[k]['t'] = sorted(res[k]['t'], key=lambda x: (x[0], x[2]))
    if falta: log(f'  {g}: {len(falta)} torneios sem elenco do campeão: ' + '; '.join(falta[:40]))
    return res, {k: ' + '.join(sorted(v)) for k, v in fonte.items()}

# ---------------------------------------------------------------- principal
def main():
    jogos = [g for g in (ARGS or JOGOS) if g in JOGOS]
    jog = jogadores_do_jogo()
    atual = json.loads(SAIDA.read_text(encoding='utf-8')) if SAIDA.exists() else {}
    rosters = json.loads(ROSTERS.read_text(encoding='utf-8')) if ROSTERS.exists() else {}
    fontes_tot = atual.get('_fontes', {})
    for g in jogos:
        log(f'== {g}: {len(jog[g])} jogadores no jogo')
        if g == 'lol': res, fonte = titulos_lol(jog['lol'])
        else: res, fonte = titulos_outro(g, jog[g], rosters)
        atual[g] = {k: {'n': v['n'], 't': [list(x) for x in v['t']]} for k, v in sorted(res.items())}
        cont = {}
        for f in fonte.values(): cont[f] = cont.get(f, 0) + 1
        fontes_tot[g] = {'jogadores': len(res), 'titulos': sum(len(v['t']) for v in res.values()), 'por_fonte': cont}
        log(f'  {g}: {len(res)} jogadores com títulos ({fontes_tot[g]["titulos"]} títulos) · {cont}')
    atual['_fontes'] = fontes_tot
    atual['_info'] = 'Gerado por tools/buscar_titulos.py. LoL: Leaguepedia (CC BY-SA) e BrasLOL; outros: história real do jogo e Liquipedia (CC BY-SA 3.0).'
    ordem = {k: atual[k] for k in ['_info', '_fontes'] + [g for g in JOGOS if g in atual]}
    SAIDA.write_text(json.dumps(ordem, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    RELAT.write_text('\n'.join(LOG) + '\n', encoding='utf-8')
    log(f'Gravado {SAIDA.relative_to(RAIZ)} e {RELAT.relative_to(RAIZ)}')

if __name__ == '__main__':
    main()
