import React, { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Play } from "lucide-react";
import type { Documentary } from "../../../types/documentary";
import { cosmicSound } from "../../../utils/cosmos/sound";

const YOUTUBE_ORIGIN = "https://www.youtube-nocookie.com";

/** YouTube player states (iframe postMessage API) */
const PLAYING = [1, 3]; // playing, buffering
const STOPPED = [0, 2]; // ended, paused

/**
 * The universe goes quiet while a documentary plays, so only the video is heard;
 * its sound comes back when the video is paused, ends or is closed
 */
const useQuietUniverse = (
  iframeRef: React.RefObject<HTMLIFrameElement | null>,
  active: boolean,
): void => {
  useEffect(() => {
    if (!active) return;
    let holding = true;
    cosmicSound.setExternalAudio(true);
    const hold = (next: boolean): void => {
      if (next === holding) return;
      holding = next;
      cosmicSound.setExternalAudio(next);
    };
    const handleMessage = (event: MessageEvent): void => {
      if (event.source !== iframeRef.current?.contentWindow) return;
      let data: { event?: string; info?: unknown };
      try {
        data =
          typeof event.data === "string" ? JSON.parse(event.data) : event.data;
      } catch {
        return;
      }
      const state =
        data?.event === "onStateChange"
          ? data.info
          : (data?.info as { playerState?: number } | undefined)?.playerState;
      if (typeof state !== "number") return;
      if (PLAYING.includes(state)) hold(true);
      else if (STOPPED.includes(state)) hold(false);
    };
    window.addEventListener("message", handleMessage);
    return () => {
      window.removeEventListener("message", handleMessage);
      if (holding) cosmicSound.setExternalAudio(false);
    };
  }, [iframeRef, active]);
};

type VideoPlayerProps = {
  video: Documentary;
  isPlaying: boolean;
  onPlay: () => void;
};

/**
 * Lightweight YouTube player ("facade"):
 * shows only the thumbnail until the user presses play, then loads the
 * privacy-friendly youtube-nocookie iframe. Keeps the page fast.
 */
const VideoPlayer: React.FC<VideoPlayerProps> = ({
  video,
  isPlaying,
  onPlay,
}) => {
  const { t } = useTranslation();
  const iframeRef = useRef<HTMLIFrameElement>(null);
  useQuietUniverse(iframeRef, isPlaying);

  if (isPlaying) {
    return (
      <iframe
        ref={iframeRef}
        // enablejsapi: the player reports play / pause, so the universe sound can follow
        src={`${YOUTUBE_ORIGIN}/embed/${video.youtubeId}?autoplay=1&rel=0&enablejsapi=1&origin=${encodeURIComponent(window.location.origin)}`}
        onLoad={(event) =>
          event.currentTarget.contentWindow?.postMessage(
            JSON.stringify({ event: "listening", id: video.youtubeId }),
            YOUTUBE_ORIGIN,
          )
        }
        title={t(`documentaries.titles.${video.id}`)}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
        className="absolute inset-0 size-full"
      />
    );
  }

  return (
    <button
      type="button"
      onClick={onPlay}
      aria-label={t("documentaries.play", {
        title: t(`documentaries.titles.${video.id}`),
      })}
      className="group absolute inset-0 size-full cursor-pointer"
    >
      <img
        src={`https://i.ytimg.com/vi/${video.youtubeId}/hqdefault.jpg`}
        // The 480px poster alone looks soft in a stage this wide (and on high-density
        // phones): the browser picks the copy that fits. The 4:3 copies carry black bars,
        // which object-cover crops away in the 16:9 frame
        srcSet={`https://i.ytimg.com/vi/${video.youtubeId}/hqdefault.jpg 480w, https://i.ytimg.com/vi/${video.youtubeId}/sddefault.jpg 640w, https://i.ytimg.com/vi/${video.youtubeId}/maxresdefault.jpg 1280w`}
        sizes="(min-width: 1024px) 60vw, 100vw"
        alt=""
        width={480}
        height={360}
        loading="lazy"
        decoding="async"
        draggable={false}
        className="size-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
      />
      {/* Darken + cosmic tint for legibility */}
      <span className="absolute inset-0 bg-linear-to-t from-slate-950/80 via-slate-950/10 to-transparent" />

      {/* Play button with pulsing ring */}
      <span className="absolute inset-0 flex items-center justify-center">
        <span className="play-button relative flex items-center justify-center size-[64px] sm-md:size-[76px] 4xl:size-[110px] rounded-full transition-transform duration-300 group-hover:scale-110">
          <span className="absolute inset-0 rounded-full border border-amber-400/40 animate-ping [animation-duration:2.4s] motion-reduce:animate-none" />
          <Play
            aria-hidden="true"
            className="ml-[4px] size-[26px] sm-md:size-[30px] 4xl:size-[44px] text-white fill-white"
          />
        </span>
      </span>
    </button>
  );
};

export default VideoPlayer;
