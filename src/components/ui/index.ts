// 공용 UI 컴포넌트 — docs/redesign-2026-12.md §4.
// 화면에서는 `import { Button, Card } from "@/components/ui";` 로 가져다 쓴다.

export { Button } from "./Button";
export type {
  ButtonProps,
  ButtonAsButtonProps,
  ButtonAsLinkProps,
  ButtonVariant,
  ButtonSize,
} from "./Button";

export { IconButton } from "./IconButton";
export type {
  IconButtonProps,
  IconButtonAsButtonProps,
  IconButtonAsLinkProps,
  IconButtonSize,
  IconButtonVariant,
} from "./IconButton";

export { Segmented } from "./Segmented";
export type {
  SegmentedProps,
  SegmentedOption,
  SegmentedValue,
  SegmentedSize,
} from "./Segmented";

export { Chip } from "./Chip";
export type { ChipProps, ChipSize } from "./Chip";

export { Card } from "./Card";
export type { CardProps, CardElement, CardPadding } from "./Card";

export { PageHeader } from "./PageHeader";
export type { PageHeaderProps, PageHeaderSubPlacement } from "./PageHeader";

export { Amount, formatAmount, MINUS_SIGN } from "./Amount";
export type {
  AmountProps,
  AmountType,
  AmountSize,
  FormatAmountOptions,
} from "./Amount";

export { Badge } from "./Badge";
export type { BadgeProps, BadgeTone } from "./Badge";

export { Field } from "./Field";
export type { FieldProps, FieldControlProps } from "./Field";

export { EmptyState } from "./EmptyState";
export type { EmptyStateProps } from "./EmptyState";

export { Avatar } from "./Avatar";
export type { AvatarProps } from "./Avatar";

export { Checkbox } from "./Checkbox";
export type { CheckboxProps } from "./Checkbox";

export { DoneMark } from "./DoneMark";

export { Dot } from "./Dot";
export type { DotProps } from "./Dot";

export { Kbd } from "./Kbd";
export type { KbdProps } from "./Kbd";

export { KeyValueList } from "./KeyValueList";
export type { KeyValueListProps, KeyValueItem } from "./KeyValueList";

export { Marker } from "./Marker";

export { Notice } from "./Notice";
export type { NoticeProps, NoticeTone } from "./Notice";

export { ProgressBar } from "./ProgressBar";
export type { ProgressBarProps, ProgressTone } from "./ProgressBar";

export { RowList, Row } from "./RowList";
export type { RowListProps, RowProps, RowHeight, RowInset } from "./RowList";

export { SegmentedNav } from "./SegmentedNav";
export type { SegmentedNavProps, SegmentedNavItem } from "./SegmentedNav";

export { StackedBar, STACKED_COLOR } from "./StackedBar";
export type { StackedBarProps, StackedTone } from "./StackedBar";

export { Switch } from "./Switch";
export type { SwitchProps } from "./Switch";

export { Table } from "./Table";
export type { TableProps } from "./Table";

export { TextLink } from "./TextLink";
export type { TextLinkProps } from "./TextLink";
