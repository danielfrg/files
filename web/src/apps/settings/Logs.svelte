<script lang="ts">
  import { LogViewer } from "../../design-system/custom/log-viewer";
</script>

<div class="top">
  <h2>Logs</h2>
</div>
<LogViewer url="/api/logs" errorText="Files doesn’t answer. Trying again…" />
