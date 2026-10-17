import React from "react";

type FormulaProps = {
  /** Tiny markup: `_{…}` subscript, `^{…}` superscript */
  value: string;
  className?: string;
  as?: "p" | "span";
};

/** An equation or a symbol, with real subscripts and superscripts */
const Formula: React.FC<FormulaProps> = ({
  value,
  className,
  as: Tag = "p",
}) => (
  <Tag className={className}>
    {value.split(/([_^]\{[^}]*\})/).map((part, index) => {
      if (part.startsWith("_{"))
        return <sub key={index}>{part.slice(2, -1)}</sub>;
      if (part.startsWith("^{"))
        return <sup key={index}>{part.slice(2, -1)}</sup>;
      return <React.Fragment key={index}>{part}</React.Fragment>;
    })}
  </Tag>
);

export default Formula;
