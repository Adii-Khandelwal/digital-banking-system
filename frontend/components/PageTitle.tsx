import type { ElementType } from "react";

export default function PageTitle({ as: Tag = "h1", className, children, ...rest }: { as?: ElementType; className?: string; children: React.ReactNode } & React.HTMLAttributes<HTMLElement>) {
  return (
    <Tag {...rest} className={`page-title${className ? " " + className.replace("page-title", "").trim() : ""}`}>
      {children}
    </Tag>
  );
}
