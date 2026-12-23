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

/** @typedef {React.ButtonHTMLAttributes<HTMLButtonElement> & {variant?:string, size?:string, loading?:boolean, loadingLabel?:React.ReactNode, asChild?:boolean, disabledReason?:string}} ButtonProps */
const Button = React.forwardRef((/** @type {ButtonProps} */ { className, variant='primary', size='md', loading=false, loadingLabel, disabled=false, disabledReason, asChild = false, children, ...props }, ref) => {
  const Comp = asChild ? Slot : "button";
  // Ocupado (loading) não é indisponível (disabled): o botão nativo não recebe
  // `disabled`, para manter o foco e o nome acessível durante o envio. O bloqueio
  // de nova ação (mouse, toque, teclado, envio implícito do formulário e Slot)
  // fica nos handlers abaixo, que cancelam o evento.
  const busy=Boolean(loading);
  const blocked=disabled||busy;
  // Indisponível com motivo (F16): continua focável (aria-disabled, sem disabled nativo)
  // para o teclado e o leitor de tela chegarem à explicação; o mouse a vê no title.
  const reasonId=React.useId();
  // Com asChild o filho é de quem chama; o motivo só vale no <button> próprio.
  const reason=disabled&&disabledReason&&!asChild?disabledReason:'';
  const softDisabled=asChild&&disabled||Boolean(reason);
  const describedBy=[props['aria-describedby'],reason?reasonId:''].filter(Boolean).join(' ')||undefined;
  // A descrição fica fora do botão: texto dentro dele entraria no nome acessível.
  return (<>
    <Comp
      data-slot="button"
      data-mrc-role={buttonRole(variant)}
      data-mrc-size={buttonSize(size)}
      data-mrc-link={variant==='link'||undefined}
      className={cn('mrc-button',className)}
      ref={ref}
      disabled={!asChild&&disabled&&!reason||undefined}
      aria-disabled={(busy||softDisabled)||undefined}
      {...props}
      // title existente fica (pode ser o nome de um botão só de ícone); o motivo segue na descrição.
      title={props.title||reason||undefined}
      aria-describedby={describedBy}
      aria-busy={busy?true:props['aria-busy']}
      tabIndex={asChild&&disabled&&!reason?-1:props.tabIndex}
      onClickCapture={event=>{if(blocked){event.preventDefault();event.stopPropagation();return;}props.onClickCapture?.(event);}}
      onClick={event=>{if(blocked){event.preventDefault();event.stopPropagation();return;}props.onClick?.(event);}}
    >{asChild?children:<>{loading&&<span className="mrc-button__spinner" aria-hidden="true"/>}{label(loading&&loadingLabel?loadingLabel:children)}</>}</Comp>
    {reason&&<span id={reasonId} className="mrc-button__reason">{reason}</span>}
  </>);
});
Button.displayName = "Button";

export { Button };
