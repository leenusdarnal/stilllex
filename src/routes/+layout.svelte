<script lang="ts">
  import '../app.css';

  let { children } = $props();
</script>

<svelte:head>
  <title>StillLex — Legal & Regulatory Knowledge Base</title>
  <meta
    name="description"
    content="A searchable, verified repository of Sikkim's liquor laws and regulatory documents."
  />
</svelte:head>

{@render children()}
