// /Users/alvinwang/Projects/gini_index.js
// GitHub Copilot
// Vanilla JS single-file app: fetch Gini index per country and render a responsive UI.
// Usage: include this script in a simple HTML page (or open an empty page and add <script src="gini_index.js"></script>)

(() => {
    'use strict';

    const API_URL = 'https://restcountries.com/v3.1/all?fields=name,flags,gini,region,population,cca2';
    const CACHE_KEY = 'gini_countries_cache_v1';
    const CACHE_TTL = 1000 * 60 * 60 * 24; // 24h

    // Insert styles
    const style = document.createElement('style');
    style.textContent = `
    :root{
        --bg:#0f1724;
        --card:#0b1220;
        --muted:#94a3b8;
        --accent:#60a5fa;
        --glass: rgba(255,255,255,0.03);
        --radius:12px;
        font-family: Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial;
    }
    html,body{height:100%;margin:0;background:linear-gradient(180deg,#071025 0%,#071224 60%);color:#e6eef8}
    .gini-app{
        max-width:1100px;
        margin:28px auto;
        padding:24px;
        border-radius:16px;
        background: linear-gradient(180deg, rgba(255,255,255,0.02), rgba(255,255,255,0.01));
        box-shadow: 0 8px 30px rgba(2,6,23,0.6), inset 0 1px 0 rgba(255,255,255,0.02);
        min-height:600px;
        backdrop-filter: blur(6px);
    }
    .gini-header{display:flex;align-items:center;gap:16px;margin-bottom:18px}
    .gini-title{font-size:20px;font-weight:600;letter-spacing:0.2px}
    .gini-sub{font-size:13px;color:var(--muted);margin-top:2px}
    .controls{display:flex;gap:12px;flex-wrap:wrap;margin-top:12px}
    .search{
        display:flex;align-items:center;gap:8px;background:var(--glass);padding:8px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.03);
        min-width:240px;color:var(--muted)
    }
    .search input{
        background:transparent;border:0;outline:0;color:inherit;font-size:14px;width:260px;
    }
    .select, .btn {
        background:transparent;border:1px solid rgba(255,255,255,0.04);padding:8px 12px;border-radius:10px;color:var(--muted);cursor:pointer;
    }
    .select select{background:transparent;border:0;color:inherit;outline:0}
    .btn{display:inline-flex;align-items:center;gap:8px}
    .stats{margin-left:auto;display:flex;gap:12px;align-items:center;color:var(--muted);font-size:13px}
    .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px;margin-top:18px}
    .card{
        background:linear-gradient(180deg, rgba(255,255,255,0.01), rgba(255,255,255,0.006));
        border-radius:12px;padding:12px;display:flex;flex-direction:column;gap:10px;border:1px solid rgba(255,255,255,0.02);
        transition:transform .14s ease, box-shadow .14s ease;
    }
    .card:hover{transform:translateY(-6px);box-shadow:0 12px 30px rgba(0,0,0,0.5)}
    .flag-row{display:flex;gap:10px;align-items:center}
    .flag{
        width:56px;height:40px;border-radius:8px;overflow:hidden;background:linear-gradient(180deg,#e6eef8 0,#fff0 100%);
        box-shadow: 0 4px 10px rgba(2,6,23,0.5);flex-shrink:0;border:1px solid rgba(255,255,255,0.02)
    }
    .flag img{width:100%;height:100%;object-fit:cover;display:block}
    .country{font-weight:600}
    .meta{font-size:12px;color:var(--muted)}
    .gini-row{display:flex;align-items:center;gap:12px;justify-content:space-between}
    .bar-wrap{flex:1;height:10px;background:rgba(255,255,255,0.03);border-radius:8px;overflow:hidden;margin-left:12px}
    .bar{height:100%;border-radius:8px 0 0 8px;transition:width .4s ease}
    .no-data{color:var(--muted);font-style:italic}
    .loader{display:flex;align-items:center;gap:8px;color:var(--muted)}
    @media (max-width:520px){ .search input{width:120px} .stats{display:none} }
    `;
    document.head.appendChild(style);

    // Create root container
    function makeRoot() {
        let root = document.querySelector('.gini-app');
        if (!root) {
            root = document.createElement('div');
            root.className = 'gini-app';
            document.body.appendChild(root);
        }
        root.innerHTML = `
            <div class="gini-header">
                <div>
                    <div class="gini-title">World Gini Index — Countries</div>
                    <div class="gini-sub">Visualize income inequality (Gini coefficient) per country. Data from REST Countries API.</div>
                </div>
                <div class="stats" aria-hidden="true">
                    <div class="loader" id="loader">Loading…</div>
                </div>
            </div>

            <div class="controls" role="toolbar" aria-label="Controls">
                <label class="search" title="Search country">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M21 21l-4.35-4.35"></path><circle cx="11" cy="11" r="6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
                    <input id="search" placeholder="Search countries">
                </label>

                <div class="select">
                    <label for="regionSelect" style="display:inline-block;color:var(--muted);font-size:13px">Region</label>
                    <select id="regionSelect" aria-label="Filter by region">
                        <option value="">All</option>
                        <option>Africa</option>
                        <option>Americas</option>
                        <option>Asia</option>
                        <option>Europe</option>
                        <option>Oceania</option>
                        <option>Antarctic</option>
                    </select>
                </div>

                <div class="select">
                    <label for="sortSelect" style="display:inline-block;color:var(--muted);font-size:13px">Sort</label>
                    <select id="sortSelect" aria-label="Sort countries">
                        <option value="gini_desc">Gini: high → low</option>
                        <option value="gini_asc">Gini: low → high</option>
                        <option value="name_asc">Name: A → Z</option>
                        <option value="name_desc">Name: Z → A</option>
                        <option value="pop_desc">Population</option>
                    </select>
                </div>

                <button class="btn" id="refreshBtn" title="Refresh data (bypass cache)">Refresh</button>
            </div>

            <div id="summary" style="margin-top:14px;color:var(--muted);font-size:13px"></div>
            <div class="grid" id="grid" aria-live="polite"></div>
        `;
        return root;
    }

    function setLoader(visible, text = 'Loading…') {
        const loader = document.getElementById('loader');
        if (!loader) return;
        loader.textContent = visible ? text : '';
    }

    // Fetch with cache
    async function fetchCountries(force = false) {
        try {
            const cached = localStorage.getItem(CACHE_KEY);
            if (!force && cached) {
                const {ts, data} = JSON.parse(cached);
                if (Date.now() - ts < CACHE_TTL) {
                    return data;
                }
            }
            const res = await fetch(API_URL);
            if (!res.ok) throw new Error('Failed to fetch countries');
            const json = await res.json();
            localStorage.setItem(CACHE_KEY, JSON.stringify({ts: Date.now(), data: json}));
            return json;
        } catch (err) {
            // If network failed but cache available, use it
            const cached = localStorage.getItem(CACHE_KEY);
            if (cached) {
                const {data} = JSON.parse(cached);
                return data;
            }
            throw err;
        }
    }

    function extractGini(country) {
        // REST Countries v3 returns gini as object: { "2018": 32.1 }
        if (!country.gini) return null;
        const entries = Object.entries(country.gini).filter(([k,v]) => !isNaN(Number(v)));
        if (entries.length === 0) return null;
        // choose the most recent year (largest numeric key)
        entries.sort((a,b) => Number(b[0]) - Number(a[0]));
        const [year, value] = entries[0];
        return {year: String(year), value: Number(value)};
    }

    function processRaw(raw) {
        // Map to normalized objects
        return raw.map(c => {
            const name = (c.name && (c.name.common || c.name.official)) ? (c.name.common || c.name.official) : 'Unknown';
            const flag = c.flags ? (c.flags.svg || c.flags.png) : '';
            const g = extractGini(c);
            return {
                name,
                flag,
                region: c.region || '',
                population: c.population || 0,
                code: c.cca2 || c.cca3 || name.slice(0,3),
                gini: g ? g.value : null,
                giniYear: g ? g.year : null
            };
        });
    }

    // Utilities
    function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
    function colorForGini(gini) {
        // Map 20 (low) -> green, 55 (high) -> red
        if (gini === null) return '#475569';
        const p = clamp((gini - 20) / (55 - 20), 0, 1);
        // interpolate from green to red via orange
        const r = Math.round(34 + (255 - 34) * p);
        const g = Math.round(197 - (197 - 67) * p);
        const b = Math.round(94 - (94 - 54) * p);
        return `rgb(${r},${g},${b})`;
    }

    // Render functions
    function renderGrid(items) {
        const grid = document.getElementById('grid');
        grid.innerHTML = '';
        if (!items || items.length === 0) {
            grid.innerHTML = `<div class="no-data">No countries found.</div>`;
            return;
        }

        const frag = document.createDocumentFragment();
        items.forEach(country => {
            const card = document.createElement('article');
            card.className = 'card';
            card.setAttribute('role','article');
            card.innerHTML = `
                <div class="flag-row">
                    <div class="flag" aria-hidden="true"><img src="${country.flag || ''}" alt="${country.name} flag"></div>
                    <div style="min-width:0">
                        <div class="country">${country.name}</div>
                        <div class="meta">${country.region || '—'} • ${country.population.toLocaleString()} people</div>
                    </div>
                </div>

                <div style="display:flex;align-items:center;gap:8px;justify-content:space-between">
                    <div style="display:flex;align-items:center;gap:8px">
                        <div style="font-size:12px;color:var(--muted)">Gini</div>
                        <div style="font-weight:700">${country.gini !== null ? country.gini.toFixed(1) : '<span class="no-data">—</span>'}</div>
                        <div style="font-size:11px;color:var(--muted)">${country.giniYear ? '(' + country.giniYear + ')' : ''}</div>
                    </div>
                </div>

                <div class="gini-row">
                    <div style="font-size:12px;color:var(--muted)">Inequality</div>
                    <div style="display:flex;align-items:center;flex:1">
                        <div class="bar-wrap" aria-hidden="true">
                            <div class="bar" style="width:${country.gini !== null ? clamp(country.gini,0,100) + '%' : '6%'}; background:${colorForGini(country.gini)}"></div>
                        </div>
                        <div style="width:48px;text-align:right;font-size:12px;color:var(--muted);margin-left:8px">
                            ${country.gini !== null ? country.gini.toFixed(1) : '—'}
                        </div>
                    </div>
                </div>
            `;
            frag.appendChild(card);
        });
        grid.appendChild(frag);
    }

    function updateSummary(items, allCount) {
        const s = document.getElementById('summary');
        const has = items.filter(i => i.gini !== null);
        const avg = has.length ? (has.reduce((a,b)=>a+b.gini,0)/has.length) : null;
        s.textContent = `Showing ${items.length} / ${allCount} countries — ${has.length} have Gini data. Average (available data): ${avg ? avg.toFixed(2) : '—'}`;
    }

    // App state and handlers
    async function bootstrap() {
        const root = makeRoot();
        const searchInput = root.querySelector('#search');
        const regionSelect = root.querySelector('#regionSelect');
        const sortSelect = root.querySelector('#sortSelect');
        const refreshBtn = root.querySelector('#refreshBtn');

        setLoader(true, 'Loading countries…');

        let raw = [];
        try {
            const json = await fetchCountries(false);
            raw = processRaw(json);
        } catch (err) {
            setLoader(false);
            const grid = document.getElementById('grid');
            grid.innerHTML = `<div class="no-data">Failed to load data. ${err.message}</div>`;
            return;
        }

        setLoader(false);
        const allCount = raw.length;

        // initial sorting: gini_desc
        let state = {
            query: '',
            region: '',
            sort: 'gini_desc',
            items: raw.slice()
        };

        function applyFiltersAndRender() {
            const q = state.query.trim().toLowerCase();
            let filtered = raw.filter(c => {
                if (state.region && c.region !== state.region) return false;
                if (q) {
                    return c.name.toLowerCase().includes(q);
                }
                return true;
            });

            // Sorting
            switch (state.sort) {
                case 'gini_desc':
                    filtered.sort((a,b) => (b.gini === null ? -Infinity : b.gini) - (a.gini === null ? -Infinity : a.gini));
                    break;
                case 'gini_asc':
                    filtered.sort((a,b) => (a.gini === null ? Infinity : a.gini) - (b.gini === null ? Infinity : b.gini));
                    break;
                case 'name_asc':
                    filtered.sort((a,b) => a.name.localeCompare(b.name));
                    break;
                case 'name_desc':
                    filtered.sort((a,b) => b.name.localeCompare(a.name));
                    break;
                case 'pop_desc':
                    filtered.sort((a,b) => b.population - a.population);
                    break;
                default:
                    break;
            }

            state.items = filtered;
            renderGrid(filtered);
            updateSummary(filtered, allCount);
        }

        // Debounce helper
        function debounce(fn, wait=180){
            let t;
            return function(...args){
                clearTimeout(t);
                t = setTimeout(()=>fn.apply(this,args), wait);
            };
        }

        const debouncedApply = debounce(() => applyFiltersAndRender(), 180);

        // Event listeners
        searchInput.addEventListener('input', (e) => {
            state.query = e.target.value;
            debouncedApply();
        });

        regionSelect.addEventListener('change', (e) => {
            state.region = e.target.value;
            applyFiltersAndRender();
        });

        sortSelect.addEventListener('change', (e) => {
            state.sort = e.target.value;
            applyFiltersAndRender();
        });

        refreshBtn.addEventListener('click', async () => {
            setLoader(true, 'Refreshing…');
            try {
                const json = await fetchCountries(true);
                raw = processRaw(json);
                setLoader(false);
                applyFiltersAndRender();
            } catch (err) {
                setLoader(false);
                alert('Refresh failed: ' + err.message);
            }
        });

        // initial render
        applyFiltersAndRender();
    }

    // Start
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', bootstrap);
    } else {
        bootstrap();
    }

})();