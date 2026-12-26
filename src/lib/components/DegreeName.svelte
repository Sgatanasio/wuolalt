<!-- A Degree's name where many are shown together: "Grado en" is only read aloud. -->
<script lang="ts">
	let { name }: { name: string } = $props();

	const PREFIX = 'Grado en ';
	const short = $derived(name.startsWith(PREFIX) ? name.slice(PREFIX.length) : name);
</script>

{#if short !== name}<span class="visually-hidden">{PREFIX}</span>{/if}{short}
