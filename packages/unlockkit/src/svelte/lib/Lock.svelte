<!--
  @component
  Hides `children` until the user has unlocked. Children are not created while locked.
-->
<script lang="ts">
import { getDefaults } from "./config.ts";
import LockContent from "./LockContent.svelte";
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
const policy = $derived({ after, maxAge, setup });
const current = watchLock(() => policy);
const locked = $derived(current.status !== "unlocked");

// The records that this content was created for. After an account change or a reset, the next user
// must not find the last one's input.
let unlockedFor = $state<number>();
$effect(() => {
  if (!locked) unlockedFor = current.generation;
  else if (current.status === "setup") unlockedFor = undefined;
});
const isKept = $derived(
  keepMounted &&
    unlockedFor !== undefined &&
    (current.status === "pending" || unlockedFor === current.generation),
);
</script>

{#if !locked || isKept}
  {#key current.generation}
    <LockContent {policy} generation={current.generation} {children} />
  {/key}
{/if}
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
