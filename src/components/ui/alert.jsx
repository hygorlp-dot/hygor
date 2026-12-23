import * as React from "react";
import { cva } from "class-variance-authority";
import { CircleAlert, Info, TriangleAlert } from "lucide-react";

import { cn } from "../../lib/utils";

const alertVariants = cva(
  "relative w-full rounded-(--arcd-radius-md) border p-4 [&>svg]:absolute [&>svg]:left-4 [&>svg]:top-4",
  {
    variants: {
      variant: {
        default: "border-(--arcd-border-default) bg-(--arcd-surface-card) text-(--arcd-text-primary) [&>svg]:text-(--arcd-text-primary)",
        destructive:
          "border-(--arcd-danger-border) bg-(--arcd-danger-surface) text-(--arcd-danger-text) [&>svg]:text-(--arcd-danger-text)",
        warning:
          "border-(--arcd-warning-border) bg-(--arcd-warning-surface) text-(--arcd-warning-text) [&>svg]:text-(--arcd-warning-text)",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

// F21: cada tom traz seu ícone, para o aviso não depender só da cor. O ícone fica
// à esquerda e o próprio alerta ganha o recuo, sem embrulhar os filhos: texto
// solto e layouts em flex dos consumidores continuam como estavam.
const alertIcons = { default: Info, warning: TriangleAlert, destructive: CircleAlert };

/** @type {React.ForwardRefExoticComponent<React.HTMLAttributes<HTMLDivElement> & {variant?: "default" | "destructive" | "warning", icon?: boolean} & React.RefAttributes<HTMLDivElement>>} */
const Alert = React.forwardRef(({ className, variant, icon = true, children, ...props }, ref) => {
  const Icon = alertIcons[variant || "default"];
  return (
    <div ref={ref} role="alert" className={cn(alertVariants({ variant }), icon && Icon && "pl-11", className)} {...props}>
      {icon && Icon && <Icon className="size-4 mt-0.5" data-alert-icon aria-hidden="true" focusable="false" />}
      {children}
    </div>
  );
});
Alert.displayName = "Alert";

const AlertTitle = React.forwardRef(({ className, ...props }, ref) => (
  <h5 ref={ref} className={cn("mb-1 font-medium leading-none tracking-tight", className)} {...props} />
));
AlertTitle.displayName = "AlertTitle";

/** @type {React.ForwardRefExoticComponent<React.HTMLAttributes<HTMLDivElement> & React.RefAttributes<HTMLDivElement>>} */
const AlertDescription = React.forwardRef(({ className, ...props }, ref) => (
  <div ref={ref} className={cn("text-sm [&_p]:leading-relaxed", className)} {...props} />
));
AlertDescription.displayName = "AlertDescription";

export { Alert, AlertTitle, AlertDescription };
