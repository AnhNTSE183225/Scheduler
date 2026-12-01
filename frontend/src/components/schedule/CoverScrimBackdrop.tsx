import { Show, createEffect, createMemo, createSignal, on } from 'solid-js';
import { safeHttpUrl } from '@/lib/recurrence';

/**
 * Directional scrim cover backdrop ("Option A"): renders an event cover image
 * with an opaque-left to transparent-right gradient plus a subtle bottom
 * vignette so foreground text and pills remain readable while artwork shines on the right.
 */
export function CoverScrimBackdrop(props: { imageUrl?: string | null }) {
  const [failed, setFailed] = createSignal(false);
  const src = createMemo(() => safeHttpUrl(props.imageUrl));

  createEffect(
    on(src, () => {
      setFailed(false);
    }),
  );

  return (
    <Show when={src() && !failed()}>
      <img
        src={src()!}
        alt=""
        loading="lazy"
        onError={() => setFailed(true)}
        class="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-105 pointer-events-none"
      />
      <div
        aria-hidden="true"
        class="absolute inset-0 bg-gradient-to-r from-[#0d0e12] via-[#0d0e12]/85 to-transparent pointer-events-none"
      />
      <div
        aria-hidden="true"
        class="absolute inset-0 bg-gradient-to-t from-[#0d0e12]/80 via-transparent to-transparent pointer-events-none"
      />
    </Show>
  );
}
