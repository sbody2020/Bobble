import { CalendarClock, Clock, X } from 'lucide-react-native';
import { ReactNode, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { DatePickerModal } from '@/src/components/create-account/date-picker-modal';
import { PickerModal } from '@/src/components/create-account/picker-modal';
import { useBobbleColors } from '@/src/hooks/use-bobble-colors';
import { Typography } from '@/src/theme/fonts';

const TIME_INTERVAL_MINUTES = 5;

function snapMinutesToInterval(minutes: number) {
  const snapped = Math.round(minutes / TIME_INTERVAL_MINUTES) * TIME_INTERVAL_MINUTES;
  return snapped % (24 * 60);
}

const TIME_OPTIONS = Array.from({ length: (24 * 60) / TIME_INTERVAL_MINUTES }).map((_, i) => {
  const totalMinutes = i * TIME_INTERVAL_MINUTES;
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  const isPM = h >= 12;
  const displayH = h === 0 ? 12 : h > 12 ? h - 12 : h;
  const displayM = m.toString().padStart(2, '0');
  const ampm = isPM ? 'PM' : 'AM';
  return {
    id: `${h}:${m}`,
    label: `${displayH}:${displayM} ${ampm}`,
  };
});

export function parseTaskDueAt(value?: string | null): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatDate(date: Date | null): string {
  if (!date) return '';
  return date.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatTime(date: Date | null): string {
  if (!date) return '';
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function selectedTimeId(dueAt: Date | null): string | undefined {
  if (!dueAt) return undefined;
  const totalMinutes = snapMinutesToInterval(dueAt.getHours() * 60 + dueAt.getMinutes());
  return `${Math.floor(totalMinutes / 60)}:${totalMinutes % 60}`;
}

type TaskDueEditorProps = {
  value: Date | null;
  onChange: (value: Date | null) => void;
  /**
   * Render pickers as overlays instead of stacked modals.
   * Required when this editor is already inside a Modal (iOS cannot stack them).
   */
  embedded?: boolean;
  /** Stack date and time so a narrow inline editor does not clip the labels. */
  direction?: 'row' | 'column';
  children: (fields: ReactNode) => ReactNode;
};

/**
 * Date and time controls shared with the Tasks menu.
 * The render prop lets callers place the fields in a form while the pickers
 * stay siblings of that form (needed for embedded overlays).
 */
export function TaskDueEditor({
  value,
  onChange,
  embedded = false,
  direction = 'row',
  children,
}: TaskDueEditorProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [timePickerOpen, setTimePickerOpen] = useState(false);
  const currentYear = new Date().getFullYear();

  const fields = (
    <View style={[styles.dateRow, direction === 'column' && styles.dateColumn]}>
      <DateField
        kind="date"
        label="Due date"
        value={formatDate(value)}
        onPress={() => setPickerOpen(true)}
        onClear={
          value
            ? () => {
                onChange(null);
                setTimePickerOpen(false);
              }
            : undefined
        }
        compact={!!value}
        fill={direction === 'row'}
      />
      {value ? (
        <DateField
          kind="time"
          label="Time"
          value={formatTime(value)}
          onPress={() => setTimePickerOpen(true)}
          compact
          fill={direction === 'row'}
        />
      ) : null}
    </View>
  );

  return (
    <>
      {children(fields)}
      <DatePickerModal
        visible={pickerOpen}
        embedded={embedded}
        value={value}
        minYear={currentYear}
        maxYear={currentYear + 5}
        onSelect={onChange}
        onClose={() => setPickerOpen(false)}
      />
      {timePickerOpen && value ? (
        <PickerModal
          visible={timePickerOpen}
          embedded={embedded}
          title="Select time"
          options={TIME_OPTIONS}
          searchable={false}
          selectedId={selectedTimeId(value)}
          onSelect={(id) => {
            const [h, m] = id.split(':').map(Number);
            const next = new Date(value);
            next.setHours(h, m, 0, 0);
            onChange(next);
            setTimePickerOpen(false);
          }}
          onClose={() => setTimePickerOpen(false)}
        />
      ) : null}
    </>
  );
}

function DateField({
  kind,
  label,
  value,
  onPress,
  onClear,
  compact = false,
  fill = false,
}: {
  kind: 'date' | 'time';
  label: string;
  value: string;
  onPress: () => void;
  onClear?: () => void;
  compact?: boolean;
  fill?: boolean;
}) {
  const colors = useBobbleColors();
  const glyph =
    kind === 'time' ? (
      <Clock size={18} color={colors.textSecondary} strokeWidth={2} />
    ) : (
      <CalendarClock size={18} color={colors.textSecondary} strokeWidth={2} />
    );

  const fieldStyle = [
    compact ? styles.dateFieldCompact : styles.dateField,
    {
      borderColor: colors.border,
      backgroundColor: colors.borderLight,
    },
    fill ? styles.fill : styles.stretch,
  ];

  if (compact) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={value ? `${label}, ${value}` : `Set ${label}`}
        style={fieldStyle}
      >
        <View style={styles.dateFieldCompactHeader}>
          {glyph}
          <Text
            style={[styles.dateLabelCompact, { color: colors.textSecondary }]}
            numberOfLines={1}
          >
            {label}
          </Text>
        </View>
        <View style={styles.dateFieldCompactBody}>
          <Text
            style={[styles.dateValueCompact, { color: value ? colors.text : colors.textSecondary }]}
            numberOfLines={1}
          >
            {value || 'None'}
          </Text>
          {onClear ? (
            <Pressable
              onPress={onClear}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={`Clear ${label}`}
              style={styles.clearButton}
            >
              <X size={16} color={colors.textSecondary} strokeWidth={2} />
            </Pressable>
          ) : null}
        </View>
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}, ${value}` : `Set ${label}`}
      style={fieldStyle}
    >
      {glyph}
      <Text style={[styles.dateLabel, { color: colors.text }]} numberOfLines={1}>
        {label}
      </Text>
      <Text
        style={[styles.dateValue, { color: value ? colors.text : colors.textSecondary }]}
        numberOfLines={1}
      >
        {value || 'None'}
      </Text>
      {onClear ? (
        <Pressable
          onPress={onClear}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={`Clear ${label}`}
        >
          <X size={16} color={colors.textSecondary} strokeWidth={2} />
        </Pressable>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  dateRow: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  dateColumn: {
    flexDirection: 'column',
  },
  fill: {
    flex: 1,
  },
  stretch: {
    alignSelf: 'stretch',
  },
  dateField: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  dateLabel: {
    ...Typography.body,
    flex: 1,
  },
  dateValue: {
    ...Typography.caption,
  },
  dateFieldCompact: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 6,
  },
  dateFieldCompactHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dateLabelCompact: {
    ...Typography.caption,
    fontSize: 14,
    flex: 1,
  },
  dateFieldCompactBody: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dateValueCompact: {
    ...Typography.body,
    fontSize: 15,
    flex: 1,
  },
  clearButton: {
    marginLeft: 4,
  },
});
