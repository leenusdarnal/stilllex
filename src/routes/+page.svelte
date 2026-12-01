<script lang="ts">
  let searchTerm = $state('');

  const collections = [
    { id: 'acts', number: '01', title: 'Acts & legislation', description: 'Principal Acts and enabling legislation', note: 'Collection to be indexed' },
    { id: 'rules', number: '02', title: 'Rules & regulations', description: 'Rules, regulations and amendments', note: 'Collection to be indexed' },
    { id: 'gazette', number: '03', title: 'Gazette notifications', description: 'Official notifications and corrigenda', note: 'Source inventory pending' },
    { id: 'circulars', number: '04', title: 'Circulars & orders', description: 'Departmental directions and instructions', note: 'Source inventory pending' }
  ];
</script>

<div class="app-shell">
  <aside class="sidebar">
    <a class="brand" href="#overview" aria-label="StillLex home">
      <span class="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 40 40" fill="none">
          <path d="M8 31.5V8.5h7.2l9.6 14.2V8.5H32v23h-7.1l-9.7-14.1v14.1H8Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" />
          <path d="M5 35h30" stroke="currentColor" stroke-width="1.4" />
        </svg>
      </span>
      <span class="brand-copy"><strong>StillLex</strong><small>LEGAL KNOWLEDGE BASE</small></span>
    </a>

    <div class="workspace-label">WORKSPACE</div>
    <nav class="primary-nav" aria-label="Main navigation">
      <a class="nav-link active" href="#overview" aria-current="page"><span class="nav-icon" aria-hidden="true">⌂</span>Overview</a>
      <a class="nav-link" href="#library"><span class="nav-icon" aria-hidden="true">▤</span>Legal library</a>
      <a class="nav-link" href="#acts"><span class="nav-icon" aria-hidden="true">§</span>Acts & rules</a>
      <a class="nav-link" href="#gazette"><span class="nav-icon" aria-hidden="true">▧</span>Gazette notifications</a>
      <a class="nav-link" href="#amendments"><span class="nav-icon" aria-hidden="true">↗</span>Amendments</a>
      <a class="nav-link" href="#circulars"><span class="nav-icon" aria-hidden="true">▥</span>Circulars & orders</a>
    </nav>

    <div class="sidebar-spacer"></div>
    <div class="workspace-card">
      <span class="workspace-card-label">CURRENT WORKSPACE</span>
      <strong>Sikkim</strong>
      <span class="workspace-status"><i></i>Private team space</span>
    </div>
    <div class="sidebar-footer">
      <span class="avatar">S</span>
      <span class="profile-copy"><strong>Team workspace</strong><small>Access managed by owner</small></span>
      <span class="more-mark" aria-hidden="true">···</span>
    </div>
  </aside>

  <main class="main-panel" id="overview">
    <header class="topbar">
      <div class="breadcrumbs"><span>Workspace</span><span class="crumb-slash">/</span><strong>Overview</strong></div>
      <div class="topbar-right">
        <span class="jurisdiction-pill"><span></span>Sikkim jurisdiction</span>
        <span class="topbar-divider"></span>
        <span class="today-label">LEGAL RESEARCH WORKSPACE</span>
      </div>
    </header>

    <div class="page-content">
      <section class="welcome-row">
        <div>
          <div class="eyebrow"><span class="eyebrow-line"></span>YOUR REGULATORY REFERENCE</div>
          <h1>A clearer view of<br /><em>the rules that matter.</em></h1>
          <p class="intro-copy">One considered place for Sikkim's liquor laws, notifications, amendments and departmental directions.</p>
        </div>
        <div class="edition-note">
          <span class="edition-number">SL / 01</span><span class="edition-rule"></span>
          <span class="edition-caption">SIKKIM<br />STATE COLLECTION</span>
        </div>
      </section>

      <section class="search-panel" aria-labelledby="search-heading">
        <div class="search-panel-copy">
          <span class="section-kicker">RESEARCH</span>
          <h2 id="search-heading">Find the provision you need.</h2>
          <p>Search by document title, section, rule number, Gazette reference or subject.</p>
        </div>
        <div class="search-field-wrap">
          <label class="search-field" for="global-search">
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle cx="10.8" cy="10.8" r="6.8" stroke="currentColor" stroke-width="1.6" />
              <path d="m16 16 4.5 4.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
            </svg>
            <input id="global-search" bind:value={searchTerm} placeholder="Try “licence renewal” or “Rule 12”…" autocomplete="off" />
            <kbd>⌘ K</kbd>
          </label>
          <span class="search-helper">Search will be enabled after the first verified documents are indexed.</span>
        </div>
      </section>

      <section class="collection-section" id="library" aria-labelledby="collection-heading">
        <div class="section-heading-row">
          <div><span class="section-kicker">THE COLLECTION</span><h2 id="collection-heading">Browse by document type</h2></div>
          <span class="collection-count">04 COLLECTIONS PLANNED</span>
        </div>
        <div class="collection-grid">
          {#each collections as item}
            <article class="collection-card" id={item.id}>
              <div class="collection-card-top"><span class="collection-number">{item.number}</span><span class="collection-arrow" aria-hidden="true">↗</span></div>
              <h3>{item.title}</h3>
              <p>{item.description}</p>
              <div class="collection-card-bottom"><span class="status-dot"></span>{item.note}</div>
            </article>
          {/each}
        </div>
      </section>

      <section class="lower-grid">
        <article class="empty-state-card" id="amendments">
          <div class="section-heading-row compact">
            <div><span class="section-kicker">RECENT ACTIVITY</span><h2>Recently added documents</h2></div>
            <span class="subtle-index">01 — 00</span>
          </div>
          <div class="empty-state">
            <span class="empty-state-icon" aria-hidden="true">＋</span>
            <strong>Your library begins here.</strong>
            <p>Verified source documents will appear here with their publication and effective dates.</p>
          </div>
        </article>

        <aside class="source-card" id="source-integrity">
          <span class="section-kicker">SOURCE INTEGRITY</span>
          <h2>Built on verifiable records.</h2>
          <p>Every document will retain its source, publication details, version history and verification status.</p>
          <div class="source-card-rule"></div>
          <div class="source-meta"><span>COLLECTION SCOPE</span><strong>Sikkim, India</strong></div>
          <div class="source-meta"><span>DOCUMENT STATUS</span><strong>Verification required</strong></div>
          <div class="source-meta"><span>AI ASSISTANCE</span><strong>Search only</strong></div>
        </aside>
      </section>

      <footer class="page-footer" id="circulars">
        <span>STILLLEX <span class="footer-separator">/</span> LEGAL & REGULATORY KNOWLEDGE BASE</span>
        <span>Information is organised for reference; verify the operative text before official reliance.</span>
      </footer>
    </div>
  </main>
</div>
