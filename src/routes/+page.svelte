<script lang="ts">
  import { onMount } from 'svelte';
  import type { PageData } from './$types';

  type Role = 'owner' | 'administrator' | 'editor' | 'reader';
  type User = { id: string; email: string; displayName: string | null; role: Role };
  type Source = {
    id: string;
    source_name: string;
    source_url: string;
    source_type: string;
    retrieved_at: string | null;
    verification_status: string;
    notes: string | null;
  };
  type DocumentRecord = {
    id: string;
    title: string;
    short_title: string | null;
    document_type: string;
    reference_number: string | null;
    publication_date: string | null;
    effective_date: string | null;
    issuing_authority: string | null;
    subject: string | null;
    language: string;
    legal_status: string;
    extraction_status: string;
    source_name: string | null;
    source_url: string | null;
    source_verification_status: string | null;
    page_number?: number | null;
    snippet?: string | null;
  };
  type Detail = {
    document: DocumentRecord;
    relationships: Array<{
      id: string;
      relationship_type: string;
      relationship_direction: string;
      notes: string | null;
      related_document_id: string;
      related_document_title: string;
      related_document_type: string;
      related_publication_date: string | null;
      related_legal_status: string;
    }>;
    versions: Array<Record<string, unknown>>;
    pages: Array<{
      page_number: number;
      extraction_method: string;
      extraction_confidence: number | null;
      text_length: number;
    }>;
  };

  let { data }: { data: PageData } = $props();
  let user = $derived(data.user as User | null);
  let documents = $state<DocumentRecord[]>([]);
  let documentOffset = $state(0);
  let documentTotal = $state(0);
  const documentPageSize = 50;
  let sources = $state<Source[]>([]);
  let searchResults = $state<DocumentRecord[]>([]);
  let searchOffset = $state(0);
  let searchTotal = $state(0);
  const searchPageSize = 20;
  let selected = $state<Detail | null>(null);
  let activeView = $state('overview');
  let searchTerm = $state('');
  let filterType = $state('');
  let filterStatus = $state('');
  let searchFrom = $state('');
  let searchTo = $state('');
  let busy = $state(false);
  let error = $state('');
  let notice = $state('');
  let showSourceForm = $state(false);
  let showDocumentForm = $state(false);
  let showRelationshipForm = $state(false);
  let showVersionForm = $state(false);
  let showMetadataForm = $state(false);
  let editTitle = $state('');
  let editShortTitle = $state('');
  let editReference = $state('');
  let editPublication = $state('');
  let editEffective = $state('');
  let editAuthority = $state('');
  let editSubject = $state('');
  let editLanguage = $state('English');
  let sourceName = $state('');
  let sourceUrl = $state('');
  let sourceType = $state('gazette');
  let sourceNotes = $state('');
  let sourceReviewNote = $state('');
  let docTitle = $state('');
  let docType = $state('act');
  let docSource = $state('');
  let docReference = $state('');
  let docPublication = $state('');
  let docEffective = $state('');
  let docAuthority = $state('');
  let docSubject = $state('');
  let relatedDocumentId = $state('');
  let relationshipType = $state('amends');
  let relationshipNotes = $state('');
  let versionLabel = $state('');
  let versionDate = $state('');
  let versionEffectiveFrom = $state('');
  let versionEffectiveTo = $state('');
  let versionStatus = $state('unverified');
  let versionAmendmentId = $state('');
  let versionSummary = $state('');

  const canEdit = $derived(user ? ['owner', 'administrator', 'editor'].includes(user.role) : false);
  const canReview = $derived(user ? ['owner', 'administrator'].includes(user.role) : false);

  async function api<T>(path: string, init?: RequestInit): Promise<T> {
    const response = await fetch(path, {
      ...init,
      headers: { 'content-type': 'application/json', ...init?.headers }
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error || `Request failed (${response.status}).`);
    return body as T;
  }

  async function loadWorkspace() {
    if (!user) return;
    busy = true;
    error = '';
    try {
      const documentParams = new URLSearchParams({
        limit: String(documentPageSize),
        offset: String(documentOffset)
      });
      if (filterType) documentParams.set('type', filterType);
      if (filterStatus) documentParams.set('status', filterStatus);
      const [documentData, sourceData] = await Promise.all([
        api<{ documents: DocumentRecord[]; total: number }>(
          '/api/documents?' + documentParams.toString()
        ),
        api<{ sources: Source[] }>('/api/sources')
      ]);
      documents = documentData.documents;
      documentTotal = documentData.total;
      sources = sourceData.sources;
      if (!docSource && sources.length) docSource = sources[0].id;
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Unable to load the workspace.';
    } finally {
      busy = false;
    }
  }

  onMount(() => {
    void loadWorkspace();
  });

  async function runSearch(event?: SubmitEvent) {
    event?.preventDefault();
    if (event) searchOffset = 0;
    busy = true;
    error = '';
    try {
      const params = new URLSearchParams();
      if (searchTerm.trim()) params.set('q', searchTerm.trim());
      if (filterType) params.set('type', filterType);
      if (filterStatus) params.set('status', filterStatus);
      if (searchFrom) params.set('from', searchFrom);
      if (searchTo) params.set('to', searchTo);
      params.set('limit', String(searchPageSize));
      params.set('offset', String(searchOffset));
      const result = await api<{ results: DocumentRecord[]; total: number }>(
        `/api/search?${params.toString()}`
      );
      searchResults = result.results;
      searchTotal = result.total;
      activeView = 'search';
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Search could not be completed.';
    } finally {
      busy = false;
    }
  }

  async function openDocument(id: string) {
    error = '';
    try {
      selected = await api<Detail>(`/api/documents/${encodeURIComponent(id)}`);
      editTitle = selected.document.title;
      editShortTitle = selected.document.short_title || '';
      editReference = selected.document.reference_number || '';
      editPublication = selected.document.publication_date || '';
      editEffective = selected.document.effective_date || '';
      editAuthority = selected.document.issuing_authority || '';
      editSubject = selected.document.subject || '';
      editLanguage = selected.document.language || 'English';
      activeView = 'detail';
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Unable to open this document.';
    }
  }

  async function createSource(event: SubmitEvent) {
    event.preventDefault();
    busy = true;
    error = '';
    try {
      await api('/api/sources', {
        method: 'POST',
        body: JSON.stringify({
          source_name: sourceName,
          source_url: sourceUrl,
          source_type: sourceType,
          notes: sourceNotes
        })
      });
      sourceName = '';
      sourceUrl = '';
      sourceNotes = '';
      showSourceForm = false;
      notice = 'Source record added. It is pending verification.';
      await loadWorkspace();
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Unable to add source.';
    } finally {
      busy = false;
    }
  }

  async function createDocument(event: SubmitEvent) {
    event.preventDefault();
    busy = true;
    error = '';
    try {
      await api('/api/documents', {
        method: 'POST',
        body: JSON.stringify({
          title: docTitle,
          document_type: docType,
          source_record_id: docSource,
          reference_number: docReference,
          publication_date: docPublication,
          effective_date: docEffective,
          issuing_authority: docAuthority,
          subject: docSubject
        })
      });
      docTitle = '';
      docReference = '';
      docPublication = '';
      docEffective = '';
      docAuthority = '';
      docSubject = '';
      showDocumentForm = false;
      notice = 'Document record created with unverified legal status.';
      documentOffset = 0;
      await loadWorkspace();
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Unable to create document.';
    } finally {
      busy = false;
    }
  }

  async function verifySource(source: Source, status: string) {
    error = '';
    try {
      await api(`/api/sources/${encodeURIComponent(source.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ verification_status: status, notes: sourceReviewNote || undefined })
      });
      notice = `Source marked ${status.replace('_', ' ')}.`;
      sourceReviewNote = '';
      await loadWorkspace();
      if (selected) await openDocument(selected.document.id);
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Unable to update source status.';
    }
  }

  async function updateLegalStatus(status: string) {
    if (!selected) return;
    error = '';
    try {
      await api(`/api/documents/${encodeURIComponent(selected.document.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ legal_status: status })
      });
      notice = 'Legal status updated and recorded in the audit log.';
      await openDocument(selected.document.id);
      await loadWorkspace();
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Unable to update legal status.';
    }
  }

  async function createVersion(event: SubmitEvent) {
    event.preventDefault();
    if (!selected) return;
    error = '';
    try {
      await api('/api/documents/' + encodeURIComponent(selected.document.id) + '/versions', {
        method: 'POST',
        body: JSON.stringify({
          version_label: versionLabel,
          version_date: versionDate,
          effective_from: versionEffectiveFrom,
          effective_to: versionEffectiveTo,
          status: versionStatus,
          amending_document_id: versionAmendmentId || null,
          change_summary: versionSummary
        })
      });
      showVersionForm = false;
      versionLabel = '';
      versionDate = '';
      versionEffectiveFrom = '';
      versionEffectiveTo = '';
      versionStatus = 'unverified';
      versionAmendmentId = '';
      versionSummary = '';
      notice = 'Version entry added and recorded in the audit log.';
      await openDocument(selected.document.id);
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Unable to add version entry.';
    }
  }

  async function saveMetadata(event: SubmitEvent) {
    event.preventDefault();
    if (!selected) return;
    error = '';
    try {
      await api('/api/documents/' + encodeURIComponent(selected.document.id), {
        method: 'PATCH',
        body: JSON.stringify({
          title: editTitle,
          short_title: editShortTitle || null,
          reference_number: editReference || null,
          publication_date: editPublication || null,
          effective_date: editEffective || null,
          issuing_authority: editAuthority || null,
          subject: editSubject || null,
          language: editLanguage
        })
      });
      showMetadataForm = false;
      notice = 'Document metadata updated and recorded in the audit log.';
      await openDocument(selected.document.id);
      await loadWorkspace();
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Unable to update document metadata.';
    }
  }

  async function createRelationship(event: SubmitEvent) {
    event.preventDefault();
    if (!selected) return;
    error = '';
    try {
      await api(`/api/documents/${encodeURIComponent(selected.document.id)}/relationships`, {
        method: 'POST',
        body: JSON.stringify({
          target_document_id: relatedDocumentId,
          relationship_type: relationshipType,
          notes: relationshipNotes
        })
      });
      showRelationshipForm = false;
      relationshipNotes = '';
      notice = 'Legal instrument relationship added.';
      await openDocument(selected.document.id);
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Unable to link documents.';
    }
  }

  function formatDate(value: string | null | undefined) {
    if (!value) return 'Not recorded';
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? value
      : new Intl.DateTimeFormat('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric'
        }).format(date);
  }

  function humanize(value: string | null | undefined) {
    return (value || 'unknown').replaceAll('_', ' ');
  }
</script>

<svelte:head>
  <title>StillLex — Sikkim Legal Library</title>
  <meta
    name="description"
    content="Private, source-led legal research workspace for Sikkim State legislation and departmental instruments."
  />
</svelte:head>

<div class="app-shell">
  <aside class="sidebar">
    <a
      class="brand"
      href="#overview"
      onclick={() => (activeView = 'overview')}
      aria-label="StillLex home"
    >
      <span class="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 40 40" fill="none">
          <path
            d="M8 31.5V8.5h7.2l9.6 14.2V8.5H32v23h-7.1l-9.7-14.1v14.1H8Z"
            stroke="currentColor"
            stroke-width="1.7"
            stroke-linejoin="round"
          /><path d="M5 35h30" stroke="currentColor" stroke-width="1.4" />
        </svg>
      </span>
      <span class="brand-copy"><strong>StillLex</strong><small>LEGAL KNOWLEDGE BASE</small></span>
    </a>

    <div class="workspace-label">WORKSPACE</div>
    <nav class="primary-nav" aria-label="Main navigation">
      <button
        class:active={activeView === 'overview'}
        class="nav-link"
        onclick={() => (activeView = 'overview')}
      >
        ⌂ <span>Overview</span>
      </button>
      <button
        class:active={activeView === 'library'}
        class="nav-link"
        onclick={() => (activeView = 'library')}
      >
        ▤ <span>Legal library</span>
      </button>
      <button
        class:active={activeView === 'search'}
        class="nav-link"
        onclick={() => (activeView = 'search')}
      >
        ⌕ <span>Search</span>
      </button>
      <button
        class:active={activeView === 'sources'}
        class="nav-link"
        onclick={() => (activeView = 'sources')}
      >
        ▧ <span>Source register</span>
      </button>
    </nav>

    <div class="sidebar-spacer"></div>
    <div class="workspace-card">
      <span class="workspace-card-label">CURRENT WORKSPACE</span>
      <strong>Sikkim</strong>
      <span class="workspace-status"><i></i>Private team space</span>
    </div>
    <div class="sidebar-footer">
      <span class="avatar">{user?.displayName?.slice(0, 1) || user?.email.slice(0, 1) || 'S'}</span>
      <span class="profile-copy">
        <strong>{user?.displayName || user?.email || 'Access required'}</strong><small>
          {user?.role || 'Not signed in'}
        </small>
      </span>
    </div>
  </aside>

  <main class="main-panel">
    <header class="topbar">
      <div class="breadcrumbs">
        <span>Workspace</span><span class="crumb-slash">/</span><strong>
          {activeView === 'detail' ? 'Document record' : humanize(activeView)}
        </strong>
      </div>
      <div class="topbar-right">
        <span class="jurisdiction-pill"><span></span>Sikkim jurisdiction</span><span
          class="topbar-divider"
        ></span><span class="today-label">PRIVATE LEGAL RESEARCH</span>
      </div>
    </header>

    <div class="page-content">
      {#if !user}
        <section class="access-panel">
          <span class="eyebrow"><span class="eyebrow-line"></span>PRIVATE WORKSPACE</span>
          <h1>Access is managed<br /><em>by your workspace owner.</em></h1>
          <p>
            Sign in through the configured Cloudflare Access application using an authorised team
            email. StillLex does not provide public registration.
          </p>
          <p class="muted">
            If you believe you should have access, contact the StillLex workspace owner.
          </p>
        </section>
      {:else}
        {#if error}<div class="notice error" role="alert">{error}</div>{/if}
        {#if notice}<div class="notice" role="status">
            {notice}<button
              class="notice-close"
              aria-label="Dismiss notice"
              onclick={() => (notice = '')}
            >
              ×
            </button>
          </div>{/if}

        {#if activeView === 'overview'}
          <section class="welcome-row">
            <div>
              <div class="eyebrow"><span class="eyebrow-line"></span>YOUR REGULATORY REFERENCE</div>
              <h1>A clearer view of<br /><em>the rules that matter.</em></h1>
              <p class="intro-copy">
                One considered place for Sikkim's Acts, Rules, Gazette notifications, amendments and
                departmental directions.
              </p>
            </div>
            <div class="edition-note">
              <span class="edition-number">SL / 01</span><span class="edition-rule"></span><span
                class="edition-caption"
              >
                SIKKIM<br />STATE COLLECTION
              </span>
            </div>
          </section>

          <section class="search-panel">
            <div class="search-panel-copy">
              <span class="section-kicker">RESEARCH</span>
              <h2>Find the provision you need.</h2>
              <p>Search titles, references, section text, rules and subject terms.</p>
            </div>
            <form class="search-field-wrap" onsubmit={runSearch}>
              <label class="search-field" for="global-search">
                <span aria-hidden="true">⌕</span><input
                  id="global-search"
                  bind:value={searchTerm}
                  placeholder="Try “licence renewal” or “Rule 12”…"
                  autocomplete="off"
                /><kbd>ENTER</kbd>
              </label>
              <span class="search-helper">
                Search is restricted to the authenticated Sikkim collection.
              </span>
            </form>
          </section>

          <section class="stats-grid" aria-label="Collection summary">
            <article>
              <span>DOCUMENT RECORDS</span><strong>{documents.length}</strong><small>
                Across all instrument types
              </small>
            </article>
            <article>
              <span>OFFICIAL SOURCES</span><strong>{sources.length}</strong><small>
                Source register entries
              </small>
            </article>
            <article>
              <span>AWAITING REVIEW</span><strong>
                {sources.filter((source) => source.verification_status !== 'verified').length}
              </strong><small>Sources not yet verified</small>
            </article>
            <article>
              <span>VERIFIED DOCUMENTS</span><strong>
                {documents.filter((doc) => doc.source_verification_status === 'verified').length}
              </strong><small>Source verified; legal status separate</small>
            </article>
          </section>

          <section class="collection-section">
            <div class="section-heading-row">
              <div>
                <span class="section-kicker">THE COLLECTION</span>
                <h2>Browse by document type</h2>
              </div>
              <button class="text-action" onclick={() => (activeView = 'library')}>
                View library ↗
              </button>
            </div>
            <div class="collection-grid">
              {#each [{ type: 'act', number: '01', title: 'Acts & legislation', description: 'Principal Acts and enabling legislation' }, { type: 'rule', number: '02', title: 'Rules & regulations', description: 'Rules, regulations and amendments' }, { type: 'gazette_notification', number: '03', title: 'Gazette notifications', description: 'Official notifications and corrigenda' }, { type: 'circular', number: '04', title: 'Circulars & orders', description: 'Departmental directions and instructions' }] as item}
                <button
                  class="collection-card"
                  onclick={() => {
                    filterType = item.type;
                    filterStatus = '';
                    documentOffset = 0;
                    activeView = 'library';
                    loadWorkspace();
                  }}
                >
                  <div class="collection-card-top">
                    <span class="collection-number">{item.number}</span><span
                      class="collection-arrow"
                    >
                      ↗
                    </span>
                  </div>
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                  <div class="collection-card-bottom">
                    <span class="status-dot"></span>{documents.filter(
                      (doc) => doc.document_type === item.type
                    ).length} records
                  </div>
                </button>
              {/each}
            </div>
          </section>

          <section class="lower-grid">
            <article class="empty-state-card">
              <div class="section-heading-row compact">
                <div>
                  <span class="section-kicker">RECENT ACTIVITY</span>
                  <h2>Recently added documents</h2>
                </div>
                <button class="text-action" onclick={() => (activeView = 'library')}>
                  All records ↗
                </button>
              </div>
              {#if documents.length}
                <div class="recent-list">
                  {#each documents.slice(0, 4) as doc}<button
                      class="recent-row"
                      onclick={() => openDocument(doc.id)}
                    >
                      <span>
                        <strong>{doc.title}</strong><small>
                          {humanize(doc.document_type)} · {formatDate(doc.publication_date)}
                        </small>
                      </span><span class="status-tag">{humanize(doc.legal_status)}</span>
                    </button>{/each}
                </div>
              {:else}
                <div class="empty-state">
                  <span class="empty-state-icon">＋</span><strong>Your library begins here.</strong>
                  <p>Add an official source, then create a document record linked to it.</p>
                </div>
              {/if}
            </article>
            <aside class="source-card">
              <span class="section-kicker">SOURCE INTEGRITY</span>
              <h2>Built on verifiable records.</h2>
              <p>
                Every legal instrument retains its official source, publication details, version
                history and verification status.
              </p>
              <div class="source-card-rule"></div>
              <div class="source-meta">
                <span>COLLECTION SCOPE</span><strong>Sikkim, India</strong>
              </div>
              <div class="source-meta">
                <span>DOCUMENT STATUS</span><strong>Human verified</strong>
              </div>
              <div class="source-meta"><span>AI ASSISTANCE</span><strong>Search only</strong></div>
            </aside>
          </section>
        {:else if activeView === 'library'}
          <section class="view-heading">
            <div>
              <span class="section-kicker">DOCUMENT REGISTER</span>
              <h1>The legal <em>library.</em></h1>
              <p>
                Browse instruments and open each record to inspect provenance, status and amendment
                links.
              </p>
            </div>
            {#if canEdit}<button class="primary-button" onclick={() => (showDocumentForm = true)}>
                ＋ Add document
              </button>{/if}
          </section>
          <div class="filter-row">
            <label>
              Document type<select
                bind:value={filterType}
                onchange={() => {
                  documentOffset = 0;
                  loadWorkspace();
                }}
              >
                <option value="">
                  All types
                </option>{#each ['act', 'rule', 'regulation', 'amendment', 'gazette_notification', 'circular', 'order', 'instruction', 'form', 'other'] as type}<option
                    value={type}
                  >
                    {humanize(type)}
                  </option>{/each}
              </select>
            </label><label>
              Legal status<select
                bind:value={filterStatus}
                onchange={() => {
                  documentOffset = 0;
                  loadWorkspace();
                }}
              >
                <option value="">
                  All statuses
                </option>{#each ['current', 'amended', 'superseded', 'historical', 'repealed', 'draft', 'unverified'] as status}<option
                    value={status}
                  >
                    {humanize(status)}
                  </option>{/each}
              </select>
            </label><button class="secondary-button" onclick={loadWorkspace}>Refresh</button>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>INSTRUMENT</th><th>TYPE</th><th>PUBLICATION</th><th>LEGAL STATUS</th><th>
                    SOURCE
                  </th>
                </tr>
              </thead><tbody>
                {#each documents.filter((doc) => (!filterType || doc.document_type === filterType) && (!filterStatus || doc.legal_status === filterStatus)) as doc}<tr>
                    <td>
                      <button class="record-link" onclick={() => openDocument(doc.id)}>
                        {doc.title}<small>
                          {doc.reference_number || 'Reference number not recorded'}
                        </small>
                      </button>
                    </td><td>{humanize(doc.document_type)}</td><td>
                      {formatDate(doc.publication_date)}
                    </td><td><span class="status-tag">{humanize(doc.legal_status)}</span></td><td>
                      {humanize(doc.source_verification_status)}
                    </td>
                  </tr>{:else}<tr>
                    <td colspan="5" class="table-empty">
                      No matching records. Add a document or adjust the filters.
                    </td>
                  </tr>{/each}
              </tbody>
            </table>
          </div>
          <div class="pagination-row">
            <span>
              Showing {documentTotal === 0 ? 0 : documentOffset + 1}–{Math.min(
                documentOffset + documents.length,
                documentTotal
              )} of {documentTotal} records
            </span>
            <div>
              <button
                class="secondary-button"
                disabled={documentOffset === 0 || busy}
                onclick={() => {
                  documentOffset = Math.max(0, documentOffset - documentPageSize);
                  loadWorkspace();
                }}
              >
                Previous
              </button><button
                class="secondary-button"
                disabled={documentOffset + documentPageSize >= documentTotal || busy}
                onclick={() => {
                  documentOffset += documentPageSize;
                  loadWorkspace();
                }}
              >
                Next
              </button>
            </div>
          </div>
        {:else if activeView === 'search'}
          <section class="view-heading">
            <div>
              <span class="section-kicker">FULL-TEXT RESEARCH</span>
              <h1>Search the <em>collection.</em></h1>
              <p>
                Searches indexed document metadata and extracted page text. A result is not a legal
                interpretation.
              </p>
            </div>
          </section>
          <form class="search-toolbar" onsubmit={runSearch}>
            <input
              bind:value={searchTerm}
              placeholder="Search terms, section numbers or phrases"
              aria-label="Search terms"
            /><select bind:value={filterType}>
              <option value="">
                All types
              </option>{#each ['act', 'rule', 'regulation', 'amendment', 'gazette_notification', 'circular', 'order', 'instruction', 'form', 'other'] as type}<option
                  value={type}
                >
                  {humanize(type)}
                </option>{/each}
            </select><select bind:value={filterStatus}>
              <option value="">
                All statuses
              </option>{#each ['current', 'amended', 'superseded', 'historical', 'repealed', 'draft', 'unverified'] as status}<option
                  value={status}
                >
                  {humanize(status)}
                </option>{/each}
            </select><input
              type="date"
              bind:value={searchFrom}
              aria-label="Publication date from"
            /><input type="date" bind:value={searchTo} aria-label="Publication date to" /><button
              class="primary-button"
              disabled={busy}
            >
              Search
            </button>
          </form>
          <div class="results-list">
            {#each searchResults as result}<button
                class="result-card"
                onclick={() => openDocument(result.id)}
              >
                <div class="result-meta">
                  <span>{humanize(result.document_type)}</span><span>
                    {result.page_number ? `Page ${result.page_number}` : 'Document record'}
                  </span><span>{humanize(result.legal_status)}</span>
                </div>
                <h3>{result.title}</h3>
                <p>
                  {result.snippet ||
                    result.subject ||
                    'No extracted page text is available. Open the record for source details.'}
                </p>
                <small>
                  {result.reference_number || 'No reference number'} · {formatDate(
                    result.publication_date
                  )}
                </small>
              </button>{:else}<div class="empty-state large">
                <span class="empty-state-icon">⌕</span><strong>
                  {searchTerm ? 'No matching results.' : 'Search is ready.'}
                </strong>
                <p>
                  {searchTerm
                    ? 'Try a different term or remove one of the filters.'
                    : 'Enter a keyword, rule number or Gazette reference above.'}
                </p>
              </div>{/each}
          </div>
          <div class="pagination-row">
            <span>
              Showing {searchTotal === 0 ? 0 : searchOffset + 1}–{Math.min(
                searchOffset + searchResults.length,
                searchTotal
              )} of {searchTotal} search matches
            </span>
            <div>
              <button
                class="secondary-button"
                disabled={searchOffset === 0 || busy}
                onclick={() => {
                  searchOffset = Math.max(0, searchOffset - searchPageSize);
                  runSearch();
                }}
              >
                Previous
              </button><button
                class="secondary-button"
                disabled={searchOffset + searchPageSize >= searchTotal || busy}
                onclick={() => {
                  searchOffset += searchPageSize;
                  runSearch();
                }}
              >
                Next
              </button>
            </div>
          </div>
        {:else if activeView === 'sources'}
          <section class="view-heading">
            <div>
              <span class="section-kicker">PROVENANCE REGISTER</span>
              <h1>Official <em>sources.</em></h1>
              <p>
                Record the exact official URL and verify the source before assigning an operative
                legal status.
              </p>
            </div>
            {#if canEdit}<button class="primary-button" onclick={() => (showSourceForm = true)}>
                ＋ Add source
              </button>{/if}
          </section>
          {#if canReview}<div class="review-note-bar">
              <label>
                Review note (optional)<input
                  bind:value={sourceReviewNote}
                  maxlength="2000"
                  placeholder="Reason for verification, rejection or follow-up…"
                />
              </label><small>Appended to the source record when you verify or reject it.</small>
            </div>{/if}
          <div class="source-list">
            {#each sources as source}<article class="source-row">
                <div class="source-main">
                  <strong>{source.source_name}</strong><a
                    href={source.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {source.source_url} ↗
                  </a><small>
                    {humanize(source.source_type)} · Retrieved {formatDate(source.retrieved_at)}
                  </small>{#if source.notes}<p>{source.notes}</p>{/if}
                </div>
                <div class="source-actions">
                  <span class="status-tag">
                    {humanize(source.verification_status)}
                  </span>{#if canReview && source.verification_status !== 'verified'}<button
                      class="small-action"
                      onclick={() => verifySource(source, 'verified')}
                    >
                      Verify
                    </button>{/if}{#if canReview && source.verification_status !== 'rejected'}<button
                      class="small-action danger-action"
                      onclick={() => verifySource(source, 'rejected')}
                    >
                      Reject
                    </button>{/if}
                </div>
              </article>{:else}<div class="empty-state large">
                <span class="empty-state-icon">＋</span><strong>No sources registered yet.</strong>
                <p>Add official Sikkim Government or NIC source pages to begin the catalogue.</p>
              </div>{/each}
          </div>
        {:else if activeView === 'detail' && selected}
          <div class="detail-back">
            <button class="text-action" onclick={() => (activeView = 'library')}>
              ← Back to library
            </button>
          </div>
          <section class="detail-heading">
            <div>
              <span class="section-kicker">
                {humanize(selected.document.document_type)} · SIKKIM
              </span>
              <h1>{selected.document.title}</h1>
              <p>{selected.document.reference_number || 'Reference number not recorded'}</p>
            </div>
            <div class="detail-heading-actions">
              {#if canEdit}<button
                  class="secondary-button"
                  onclick={() => (showMetadataForm = true)}
                >
                  Edit metadata
                </button>{/if}<span class="status-tag prominent">
                {humanize(selected.document.legal_status)}
              </span>
            </div>
          </section>
          <div class="detail-grid">
            <article class="detail-card">
              <span class="section-kicker">INSTRUMENT DETAILS</span>
              <dl>
                <dt>Publication date</dt>
                <dd>{formatDate(selected.document.publication_date)}</dd>
                <dt>Effective date</dt>
                <dd>{formatDate(selected.document.effective_date)}</dd>
                <dt>Issuing authority</dt>
                <dd>{selected.document.issuing_authority || 'Not recorded'}</dd>
                <dt>Language</dt>
                <dd>{selected.document.language}</dd>
                <dt>Extraction</dt>
                <dd>{humanize(selected.document.extraction_status)}</dd>
                <dt>Source verification</dt>
                <dd>{humanize(selected.document.source_verification_status)}</dd>
              </dl>
              {#if selected.document.source_url}<a
                  class="source-link"
                  href={selected.document.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open official source ↗
                </a>{:else}<p class="muted">No official source URL linked.</p>{/if}
            </article>
            <article class="detail-card">
              <span class="section-kicker">LEGAL STATUS REVIEW</span>
              <p>
                Legal status is separate from source verification. Only an owner or administrator
                can assign operative status, and the source must first be verified.
              </p>
              {#if canReview}<label class="field-label">
                  Set legal status<select
                    value={selected.document.legal_status}
                    onchange={(event) => updateLegalStatus(event.currentTarget.value)}
                  >
                    {#each ['unverified', 'draft', 'current', 'amended', 'superseded', 'historical', 'repealed'] as status}<option
                        value={status}
                      >
                        {humanize(status)}
                      </option>{/each}
                  </select>
                </label>{:else}<span class="status-tag">
                  {humanize(selected.document.legal_status)}
                </span>{/if}
            </article>
          </div>
          <section class="detail-card detail-section">
            <div class="section-heading-row">
              <div>
                <span class="section-kicker">AMENDMENT & RELATED INSTRUMENTS</span>
                <h2>Document relationships</h2>
              </div>
              {#if canEdit}<button
                  class="secondary-button"
                  onclick={() => (showRelationshipForm = !showRelationshipForm)}
                >
                  ＋ Link instrument
                </button>{/if}
            </div>
            {#if showRelationshipForm}<form class="inline-form" onsubmit={createRelationship}>
                <label>
                  Related document<select bind:value={relatedDocumentId} required>
                    <option value="">
                      Choose a document
                    </option>{#each documents.filter((doc) => doc.id !== selected?.document.id) as doc}<option
                        value={doc.id}
                      >
                        {doc.title}
                      </option>{/each}
                  </select>
                </label><label>
                  Relationship<select bind:value={relationshipType}>
                    {#each ['amends', 'amended_by', 'repeals', 'repealed_by', 'supersedes', 'superseded_by', 'corrects', 'related'] as type}<option
                        value={type}
                      >
                        {humanize(type)}
                      </option>{/each}
                  </select>
                </label><label>
                  Notes<input bind:value={relationshipNotes} maxlength="1000" />
                </label><button class="primary-button" disabled={!relatedDocumentId}>
                  Save link
                </button>
              </form>{/if}
            {#if selected.relationships.length}<div class="relationship-list">
                {#each selected.relationships as relation}<button
                    class="relationship-row"
                    onclick={() => openDocument(relation.related_document_id)}
                  >
                    <span>
                      <strong>{relation.related_document_title}</strong><small>
                        {humanize(relation.relationship_type)} · {relation.relationship_direction} · {humanize(
                          relation.related_document_type
                        )}
                      </small>
                    </span><span class="status-tag">{humanize(relation.related_legal_status)}</span>
                  </button>{/each}
              </div>{:else}<p class="muted">
                No amendment or related-instrument links have been recorded.
              </p>{/if}
          </section>
          <section class="detail-card detail-section">
            <div class="section-heading-row">
              <div>
                <span class="section-kicker">VERSION HISTORY</span>
                <h2>Recorded versions</h2>
              </div>
              {#if canEdit}<button
                  class="secondary-button"
                  onclick={() => (showVersionForm = !showVersionForm)}
                >
                  ＋ Add version
                </button>{/if}
            </div>
            {#if showVersionForm}<form class="inline-form version-form" onsubmit={createVersion}>
                <label>
                  Version label<input
                    bind:value={versionLabel}
                    required
                    maxlength="120"
                    placeholder="e.g. Original / 2026 amendment"
                  />
                </label><label>
                  Amending instrument<select bind:value={versionAmendmentId}>
                    <option value="">
                      No linked amendment
                    </option>{#each documents.filter((doc) => doc.document_type === 'amendment') as amendment}<option
                        value={amendment.id}
                      >
                        {amendment.title}
                      </option>{/each}
                  </select>
                </label><label>
                  Version date<input type="date" bind:value={versionDate} />
                </label><label>
                  Effective from<input type="date" bind:value={versionEffectiveFrom} />
                </label><label>
                  Effective to<input type="date" bind:value={versionEffectiveTo} />
                </label><label>
                  Status<select bind:value={versionStatus}>
                    <option value="unverified">Unverified</option><option value="current">
                      Current
                    </option><option value="superseded">Superseded</option><option
                      value="historical"
                    >
                      Historical
                    </option>
                  </select>
                </label><label>
                  Change summary<input bind:value={versionSummary} maxlength="2000" />
                </label><button class="primary-button" disabled={busy}>Save version</button>
              </form>{/if}
            {#if selected.versions.length}
              <div class="version-list">
                {#each selected.versions as version}
                  <article>
                    <div>
                      <strong>{String(version.version_label || 'Version')}</strong><small>
                        {version.version_date
                          ? formatDate(String(version.version_date))
                          : 'Date not recorded'}
                      </small>
                    </div>
                    <div>
                      <span>{humanize(String(version.status || 'unverified'))}</span><small>
                        Effective from {version.effective_from
                          ? formatDate(String(version.effective_from))
                          : 'not recorded'}{version.effective_to
                          ? ' · to ' + formatDate(String(version.effective_to))
                          : ''}
                      </small>
                    </div>
                    {#if version.change_summary}<p>{String(version.change_summary)}</p>{/if}
                  </article>
                {/each}
              </div>
            {:else}
              <p class="muted">
                No version snapshots have been recorded. Add amending instruments as separate
                documents and link them rather than replacing the original record.
              </p>
            {/if}
          </section>
          <section class="detail-card detail-section">
            <span class="section-kicker">TEXT EXTRACTION</span>
            <h2>Indexed pages</h2>
            {#if selected.pages.length}<div class="page-list">
                {#each selected.pages as page}<div>
                    <strong>Page {page.page_number}</strong><span>
                      {humanize(page.extraction_method)} · {page.text_length.toLocaleString(
                        'en-IN'
                      )} characters
                    </span>
                  </div>{/each}
              </div>{:else}<p class="muted">
                No page text has been extracted. The official source remains the authoritative
                reference.
              </p>{/if}
          </section>
        {/if}
      {/if}

      <footer class="page-footer">
        <span>
          STILLLEX <span class="footer-separator">/</span> LEGAL & REGULATORY KNOWLEDGE BASE
        </span><span>Verify the operative text before official reliance.</span>
      </footer>
    </div>
  </main>
</div>

{#if showSourceForm}
  <div class="modal-backdrop" role="presentation">
    <dialog open class="modal" aria-modal="true" aria-labelledby="source-form-title">
      <div class="modal-heading">
        <div>
          <span class="section-kicker">PROVENANCE</span>
          <h2 id="source-form-title">Add an official source</h2>
        </div>
        <button class="close-button" onclick={() => (showSourceForm = false)} aria-label="Close">
          ×
        </button>
      </div>
      <form class="stack-form" onsubmit={createSource}>
        <label>
          Source name<input
            bind:value={sourceName}
            maxlength="160"
            required
            placeholder="e.g. Sikkim Gazette portal"
          />
        </label><label>
          Official HTTPS URL<input
            type="url"
            bind:value={sourceUrl}
            maxlength="500"
            required
            placeholder="https://www.sikkim.gov.in/..."
          />
        </label><label>
          Source type<select bind:value={sourceType}>
            <option value="gazette">Gazette</option><option value="department_portal">
              Department portal
            </option><option value="manual_upload">Manual reference</option><option
              value="other_official"
            >
              Other official source
            </option>
          </select>
        </label><label>
          Notes<textarea bind:value={sourceNotes} maxlength="2000" rows="3"></textarea>
        </label>
        <p class="form-hint">
          New sources enter a pending state. Only an owner or administrator can verify them.
        </p>
        <div class="form-actions">
          <button class="secondary-button" type="button" onclick={() => (showSourceForm = false)}>
            Cancel
          </button><button class="primary-button" disabled={busy}>Save source</button>
        </div>
      </form>
    </dialog>
  </div>
{/if}

{#if showDocumentForm}
  <div class="modal-backdrop" role="presentation">
    <dialog open class="modal wide-modal" aria-modal="true" aria-labelledby="document-form-title">
      <div class="modal-heading">
        <div>
          <span class="section-kicker">LEGAL REGISTER</span>
          <h2 id="document-form-title">Create a document record</h2>
        </div>
        <button class="close-button" onclick={() => (showDocumentForm = false)} aria-label="Close">
          ×
        </button>
      </div>
      <form class="stack-form" onsubmit={createDocument}>
        <label>Document title<input bind:value={docTitle} maxlength="240" required /></label>
        <div class="form-grid">
          <label>
            Document type<select bind:value={docType}>
              {#each ['act', 'rule', 'regulation', 'amendment', 'gazette_notification', 'circular', 'order', 'instruction', 'form', 'other'] as type}<option
                  value={type}
                >
                  {humanize(type)}
                </option>{/each}
            </select>
          </label><label>
            Official source<select bind:value={docSource} required>
              <option value="">
                Select source
              </option>{#each sources.filter((source) => source.verification_status !== 'rejected') as source}<option
                  value={source.id}
                >
                  {source.source_name} · {humanize(source.verification_status)}
                </option>{/each}
            </select>
          </label><label>
            Reference number<input bind:value={docReference} maxlength="120" />
          </label><label>
            Issuing authority<input bind:value={docAuthority} maxlength="160" />
          </label><label>
            Publication date<input type="date" bind:value={docPublication} />
          </label><label>Effective date<input type="date" bind:value={docEffective} /></label>
        </div>
        <label>Subject / summary<input bind:value={docSubject} maxlength="2000" /></label>
        <p class="form-hint">
          The record is created as unverified. This form does not upload a PDF or declare the law
          current.
        </p>
        <div class="form-actions">
          <button class="secondary-button" type="button" onclick={() => (showDocumentForm = false)}>
            Cancel
          </button><button class="primary-button" disabled={busy || !docSource}>
            Create record
          </button>
        </div>
      </form>
    </dialog>
  </div>
{/if}

{#if showMetadataForm && selected}
  <div class="modal-backdrop" role="presentation">
    <dialog open class="modal wide-modal" aria-modal="true" aria-labelledby="metadata-form-title">
      <div class="modal-heading">
        <div>
          <span class="section-kicker">RECORD MAINTENANCE</span>
          <h2 id="metadata-form-title">Edit document metadata</h2>
        </div>
        <button class="close-button" onclick={() => (showMetadataForm = false)} aria-label="Close">
          ×
        </button>
      </div>
      <form class="stack-form" onsubmit={saveMetadata}>
        <label>Document title<input bind:value={editTitle} maxlength="240" required /></label>
        <div class="form-grid">
          <label>Short title<input bind:value={editShortTitle} maxlength="160" /></label>
          <label>Reference number<input bind:value={editReference} maxlength="120" /></label>
          <label>Publication date<input type="date" bind:value={editPublication} /></label>
          <label>Effective date<input type="date" bind:value={editEffective} /></label>
          <label>Issuing authority<input bind:value={editAuthority} maxlength="160" /></label>
          <label>Language<input bind:value={editLanguage} maxlength="40" required /></label>
        </div>
        <label>
          Subject / summary<textarea bind:value={editSubject} maxlength="2000" rows="3"></textarea>
        </label>
        <p class="form-hint">
          Metadata changes do not alter the original source or legal status. All edits are audited.
        </p>
        <div class="form-actions">
          <button class="secondary-button" type="button" onclick={() => (showMetadataForm = false)}>
            Cancel
          </button><button class="primary-button" disabled={busy}>Save changes</button>
        </div>
      </form>
    </dialog>
  </div>
{/if}
