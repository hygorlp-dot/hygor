import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cn } from "../../lib/utils";
import {buttonRole,buttonSize} from '../../design-system/primitives/button-contract.js';
import '../../design-system/primitives/button-contract.css';

// Rótulo só de texto vai num span que pode encolher: o texto solto de um
// inline-flex não encolhe abaixo da maior palavra e vazaria do botão. Com o span,
// break-word quebra a palavra só como último recurso. Rótulo com ícone fica como
// está, porque o ícone precisa ser filho direto do botão.
const isText = node => typeof node === "string" || typeof node === "number";
const label = content => React.Children.toArray(content).every(isText) && React.Children.count(content) > 0
  ? <span className="mrc-button__label">{content}</span>
  : content;

/** @typedef {React.ButtonHTMLAttributes<HTMLButtonElement> & {variant?:string, size?:string, loading?:boolean, loadingLabel?:React.ReactNode, asChild?:boolean}} ButtonProps */
const Button = React.forwardRef((/** @type {ButtonProps} */ { className, variant='primary', size='md', loading=false, loadingLabel, disabled=false, asChild = false, children, ...props }, ref) => {
  const Comp = asChild ? Slot : "button";
  // Ocupado (loading) não é indisponível (disabled): o botão nativo não recebe
  // `disabled`, para manter o foco e o nome acessível durante o envio. O bloqueio
  // de nova ação (mouse, toque, teclado, envio implícito do formulário e Slot)
  // fica nos handlers abaixo, que cancelam o evento.
  const busy=Boolean(loading);
  const blocked=disabled||busy;
  return (
    <Comp
      data-slot="button"
      data-mrc-role={buttonRole(variant)}
      data-mrc-size={buttonSize(size)}
      data-mrc-link={variant==='link'||undefined}
      className={cn('mrc-button',className)}
      ref={ref}
      disabled={!asChild&&disabled||undefined}
      aria-disabled={(busy||asChild&&disabled)||undefined}
      {...props}
      aria-busy={busy?true:props['aria-busy']}
      tabIndex={asChild&&disabled?-1:props.tabIndex}
      onClickCapture={event=>{if(blocked){event.preventDefault();event.stopPropagation();return;}props.onClickCapture?.(event);}}
      onClick={event=>{if(blocked){event.preventDefault();event.stopPropagation();return;}props.onClick?.(event);}}
    >{asChild?children:<>{loading&&<span className="mrc-button__spinner" aria-hidden="true"/>}{label(loading&&loadingLabel?loadingLabel:children)}</>}</Comp>
  );
});
Button.displayName = "Button";

export { Button };
