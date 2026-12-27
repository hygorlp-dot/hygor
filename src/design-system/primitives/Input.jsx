import { forwardRef } from "react";
import { Field, useFieldIds } from "./Field.jsx";
import "./styles.css";

// prefix: afixo visual dentro do campo (ex.: "R$"), como o prefixo do GOV.UK: oculto do leitor
// de tela, não entra no valor digitado e o rótulo continua nomeando o campo.
export const Input = forwardRef(function Input({ id, label, description, required, error, prefix, className = "", fieldClassName='', 'aria-describedby': additionalDescription, ...props }, ref) {
  const ids = useFieldIds({ id, description, error, additionalDescription });
  const input = <input ref={ref} id={ids.fieldId} data-mrc-control className={`arcd-control arcd-input ${className}`.trim()} required={required} aria-invalid={Boolean(error)} aria-describedby={ids.describedBy} {...props} />;
  return <Field className={fieldClassName} label={label} required={required} description={description} error={error} htmlFor={ids.fieldId} descriptionId={ids.descriptionId} errorId={ids.errorId}>
    {prefix ? <div className="arcd-affix"><span className="arcd-affix__text" aria-hidden="true">{prefix}</span>{input}</div> : input}
  </Field>;
});
