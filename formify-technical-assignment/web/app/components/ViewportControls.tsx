import { defaultViewportSettings, renderSettingKeys, renderSettings, viewportToggleKeys, viewportToggles } from "../lib/viewportSettings";
import type { ViewportSettings } from "../lib/viewportSettings";
import styles from "../configurator.module.css";

type ViewportControlsProps = {
  settings: ViewportSettings;
  onChange: (changes: Partial<ViewportSettings>) => void;
};

const effectIcons = { room: "⬡", lighting: "☼", shadows: "◐", ambientOcclusion: "◇" } as const;

export function ViewportControls({
  settings, onChange, showSettings, onToggleSettings,
}: ViewportControlsProps & { showSettings: boolean; onToggleSettings: () => void }) {
  return (
    <section className={styles.viewportControls} aria-label="Viewport controls">
      <div className={styles.viewportToggles} role="group" aria-label="Viewport effects">
        {viewportToggleKeys.map((key) => (
          <button
            key={key}
            type="button"
            className={styles.effectButton}
            aria-pressed={settings[key]}
            disabled={key === "shadows" && !settings.lighting}
            onClick={() => onChange({ [key]: !settings[key] })}
          >
            <span className={styles.effectIcon} aria-hidden="true">{effectIcons[key]}</span>
            <span>{viewportToggles[key]}</span>
            {key !== "room" && <span className={styles.toggleTrack} aria-hidden="true" />}
          </button>
        ))}
        <button
          type="button"
          className={styles.settingsButton}
          aria-label="Render settings"
          aria-pressed={showSettings}
          aria-controls="viewport-inspector"
          title="Render settings"
          onClick={onToggleSettings}
        >
          <span aria-hidden="true">⚙</span>
        </button>
      </div>
    </section>
  );
}

export function ViewportSettingsPanel({ settings, onChange, onClose }: ViewportControlsProps & { onClose: () => void }) {
  return (
    <fieldset>
      <legend>Render settings</legend>
      <button type="button" onClick={onClose}>Back to wardrobe settings</button>
      <div className={styles.renderControls}>
        {renderSettingKeys.map((key) => {
          const setting = renderSettings[key];
          const toggle = "toggle" in setting ? setting.toggle : undefined;
          const disabled = Boolean(toggle && !settings[toggle]) || (key === "shadowIntensity" && !settings.lighting);
          return (
            <label key={key}>
              <span>{setting.label}</span>
              <input
                type="range"
                aria-label={setting.label}
                min={setting.min}
                max={setting.max}
                step={setting.step}
                value={settings[key]}
                disabled={disabled}
                onChange={(event) => onChange({ [key]: event.target.valueAsNumber })}
              />
              <span aria-hidden="true">{settings[key]}</span>
            </label>
          );
        })}
      </div>
      <button type="button" onClick={() => onChange(defaultViewportSettings)}>Reset viewport</button>
    </fieldset>
  );
}
