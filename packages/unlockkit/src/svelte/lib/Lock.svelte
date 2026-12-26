<!--
  @component
  Hides `children` until the user has unlocked. Children are not created while locked.
-->
<script lang="ts">
import { getDefaults } from "./config.ts";
import LockScreen from "./LockScreen.svelte";
import { watchLock } from "./state.svelte.ts";
import type { LockProps } from "./types.ts";

const {
  children,
  after,
  maxAge,
  setup,
  keepMounted = false,
  page = false,
  screen,
}: LockProps = $props();

const defaults = getDefaults();
const current = watchLock(() => ({ after, maxAge, setup }));
const locked = $derived(current.status !== "unlocked");

// The records that were unlocked while this content existed. After an account change or a reset,
// the next user must not find the last one's input.
let unlockedRecords = $state<string>();
$effect(() => {
  if (!locked) unlockedRecords = defaults.records;
  else if (current.status === "setup" || unlockedRecords !== defaults.records) {
    unlockedRecords = undefined;
  }
});

// Left out on the server, where a strict Content Security Policy blocks style attributes.
const display = $derived(typeof window === "undefined" ? undefined : locked ? "none" : "contents");
</script>

<!--
  Svelte keeps removed content on the page until its global transitions end, so the wrapper hides it
  at once. The key block does the same for local transitions, and stops an ending transition from
  being reversed for another account.
-->
<div inert={locked} style:display>
  {#if !locked || (keepMounted && unlockedRecords === defaults.records)}
    {#key defaults.records}
      {@render children?.()}
    {/key}
  {/if}
</div>
{#if current.status === "pending"}
  <div aria-busy="true"></div>
{:else if locked}
  <LockScreen
    status={current.status}
    details={current.details}
    {page}
    screen={screen ?? defaults.screen}
  />
{/if}
