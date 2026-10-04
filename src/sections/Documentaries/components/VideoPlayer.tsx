import React from "react";
import { useTranslation } from "react-i18next";
import { Play } from "lucide-react";
import type { Documentary } from "../../../types/documentary";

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

  if (isPlaying) {
    return (
      <iframe
        src={`https://www.youtube-nocookie.com/embed/${video.youtubeId}?autoplay=1&rel=0`}
        title={video.title}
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
      aria-label={t("documentaries.play", { title: video.title })}
      className="group absolute inset-0 size-full cursor-pointer"
    >
      <img
        src={`https://i.ytimg.com/vi/${video.youtubeId}/hqdefault.jpg`}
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
