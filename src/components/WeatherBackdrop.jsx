export default function WeatherBackdrop({ sceneId = 'clear' }) {
  return (
    <div className={`backdrop-wrap scene-${sceneId}`} aria-hidden="true">
      <img
        src="/tea-garden-backdrop.jpg"
        alt=""
        className="backdrop-img"
      />
      <div className="backdrop-scrim" />
    </div>
  );
}
