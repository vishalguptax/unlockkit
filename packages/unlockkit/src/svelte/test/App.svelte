<script lang="ts">
import type { AppSpec } from "../../../test/adapter-behaviour.ts";
import {
  type ConfirmRequest,
  Lock,
  LockConfig,
  type ScreenState,
  type UseLockResult,
} from "../lib/index.ts";
import Content from "./Content.svelte";
import Probe from "./Probe.svelte";

interface Props {
  readonly spec: AppSpec;
  readonly onLock: (lock: UseLockResult) => void;
}

const { spec, onLock }: Props = $props();
const { customScreen, customConfirm, ...options } = $derived(spec.config ?? {});
</script>

{#snippet defaultScreen({ status }: ScreenState)}
  <button type="button" data-default-screen="">{status}</button>
{/snippet}

{#snippet confirmScreen({ message, approve }: ConfirmRequest)}
  <button type="button" data-approve="" onclick={approve}>{message}</button>
{/snippet}

{#snippet content()}
  <Probe {onLock} />
  {#each spec.locks as { customScreen: hasScreen, ...lock }, index}
    {#snippet screen({ status, setup, unlock }: ScreenState)}
      <button type="button" data-custom={index} onclick={status === "setup" ? setup : unlock}>
        {status}
      </button>
    {/snippet}
    <Lock {...lock} screen={hasScreen ? screen : undefined}>
      <Content {index} onContent={spec.onContent} />
    </Lock>
  {/each}
{/snippet}

{#if spec.config}
  <LockConfig
    {...options}
    screen={customScreen ? defaultScreen : undefined}
    confirmScreen={customConfirm ? confirmScreen : undefined}
  >
    {@render content()}
  </LockConfig>
{:else}
  {@render content()}
{/if}
