import { Field } from "@base-ui/react/field";
import type { Ref } from "react";
import { Icon, type IconName } from "../icon/Icon";
import { cx } from "../lib/cx";

export interface TextFieldProps {
  /** Always there for screen readers, even when it isn't shown. */
  label: string;
  showLabel?: boolean;
  value: string;
  onChange: (value: string) => void;
  /** An example, never the label: "e.g. DrNykterstein". */
  placeholder?: string;
  /** Only when it prevents a mistake. */
  helper?: string;
  /** Replaces the helper. Say how to fix it. Show it on leaving the field or on sending, not while typing. */
  error?: string;
  leadingIcon?: IconName;
  /** More than one makes room for longer text, such as a pasted game. */
  rows?: number;
  /** For sentences: phones start with a capital and spelling is checked. */
  prose?: boolean;
  maxLength?: number;
  disabled?: boolean;
  name?: string;
  autoComplete?: string;
  onBlur?: () => void;
  ref?: Ref<HTMLInputElement>;
}

export function TextField({
  label,
  showLabel = true,
  value,
  onChange,
  placeholder,
  helper,
  error,
  leadingIcon,
  rows = 1,
  prose = false,
  maxLength,
  disabled = false,
  name,
  autoComplete = "off",
  onBlur,
  ref,
}: TextFieldProps) {
  return (
    <Field.Root
      invalid={Boolean(error)}
      disabled={disabled}
      name={name}
      className="flex w-full flex-col gap-8"
    >
      <Field.Label
        className={cx(
          showLabel ? "type-label-s" : "sr-only",
          disabled ? "text-disabled" : "text-primary"
        )}
      >
        {label}
      </Field.Label>
      <div
        className={cx(
          "flex gap-8 rounded-md border px-12 focus-ring-within transition-colors motion-fast",
          rows > 1 ? "items-start py-8" : "h-control-md items-center",
          disabled ? "bg-disabled text-disabled" : "bg-surface text-primary",
          error
            ? "border-status-danger"
            : disabled
              ? "border-default"
              : "border-default hover:border-strong"
        )}
      >
        {leadingIcon && <Icon name={leadingIcon} size={18} />}
        <Field.Control
          ref={ref}
          value={value}
          onValueChange={onChange}
          onBlur={onBlur}
          placeholder={placeholder}
          autoComplete={autoComplete}
          autoCapitalize={prose ? "sentences" : "none"}
          spellCheck={prose}
          maxLength={maxLength}
          render={rows > 1 ? <textarea rows={rows} /> : undefined}
          className="w-full resize-none min-w-0 flex-1 bg-transparent type-input outline-none placeholder:text-tertiary disabled:text-disabled"
        />
        {error && (
          <span className="text-status-danger">
            <Icon name="alert" size={18} />
          </span>
        )}
      </div>
      {error ? (
        <Field.Error match className="type-caption text-status-danger">
          {error}
        </Field.Error>
      ) : (
        helper && (
          <Field.Description className="type-caption text-tertiary">
            {helper}
          </Field.Description>
        )
      )}
    </Field.Root>
  );
}
