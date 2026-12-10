import { useState } from 'react';

export default function WeatherBackdrop({ sceneId = 'clear' }) {
  const [videoReady, setVideoReady] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);

  return (
    <div className={`backdrop-wrap scene-${sceneId}`} aria-hidden="true">
      <img
        src="/tea-garden-backdrop.jpg"
        alt=""
        className={`backdrop-img ${videoReady && !videoFailed ? 'backdrop-hidden' : ''}`}
      />
      {!videoFailed && (
        <video
          className={`backdrop-video ${videoReady ? 'backdrop-visible' : ''}`}
          autoPlay
          loop
          muted
          playsInline
          poster="/tea-garden-backdrop.jpg"
          onCanPlay={() => setVideoReady(true)}
          onError={() => setVideoFailed(true)}
        >
          <source src="/tea-garden-bg.mp4" type="video/mp4" />
          <source src="/tea-garden-bg.webm" type="video/webm" />
        </video>
      )}
      <div className="backdrop-scrim" />
    </div>
  );
}
