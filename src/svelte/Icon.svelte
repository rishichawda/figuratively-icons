<script>
  import { parts } from '../draw.js';

  let { icon, size, title, theme, hue, skin, mark, finish, contrast, page, ...rest } = $props();
  const drawn = $derived(parts(icon, { size, title, theme, hue, skin, mark, finish, contrast, page }));
</script>

<svg {...drawn.attributes} {...rest}>{@html drawn.content}</svg>
