import type { RoomSettings } from "@31/protocol";
import { MAX_STARTING_CHIPS, MIN_STARTING_CHIPS } from "@31/engine";
import { range } from "lodash-es";
import { SettingRow } from "./setting-row";

type SettingsFieldsProps = {
    // Left out for guests, who see the values but can't change them
    onChange?: (settings: RoomSettings) => void;
    settings: RoomSettings;
};

const CHIP_OPTIONS = range(MIN_STARTING_CHIPS, MAX_STARTING_CHIPS + 1);

const TURN_TIMER_OPTIONS: readonly (null | number)[] = [null, 30, 60, 90, 120];

const SettingsFields = (props: SettingsFieldsProps) => {
    const { onChange, settings } = props;

    const handleChipsChange =
        onChange === undefined
            ? undefined
            : (startingChips: number) =>
                  onChange({ ...settings, startingChips });

    const handleTimerChange =
        onChange === undefined
            ? undefined
            : (turnTimerSeconds: null | number) =>
                  onChange({ ...settings, turnTimerSeconds });

    return (
        <div className="settings">
            <SettingRow
                format={String}
                label="Starting chips"
                onChange={handleChipsChange}
                options={CHIP_OPTIONS}
                value={settings.startingChips}
            />
            <SettingRow
                format={(seconds) => (seconds === null ? "Off" : `${seconds}s`)}
                label="Turn timer"
                onChange={handleTimerChange}
                options={TURN_TIMER_OPTIONS}
                value={settings.turnTimerSeconds}
            />
        </div>
    );
};

export { SettingsFields };
