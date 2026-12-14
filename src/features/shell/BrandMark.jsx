import { BRAND } from "../../brand/identity.js";
import { useTheme } from "../../design-system/theme/ThemeProvider.jsx";

export function BrandMark({ compact = false, dark = false, signature = true }) {
  const {theme} = useTheme();
  const platformDark = dark && theme === "plataforma";
  dark = dark && (theme === "marcell" || platformDark);
  return <div className="arcd-brand-mark" style={{display:"flex",alignItems:"center",gap:"var(--arcd-space-3)",minWidth:0}}>
    <img src={platformDark?"/brand/marcell/monogram-branco.svg":dark?BRAND.monogramOnDark:BRAND.monogram} alt="MRC" width={compact?34:46} style={{height:"auto",flexShrink:0}}/>
    {!compact&&<div className="arcd-brand-word"><p style={{fontFamily:"var(--arcd-font-sans)",color:dark?"var(--arcd-text-inverse)":"var(--arcd-text-primary)",fontSize:"var(--arcd-type-card-title)",fontWeight:600,letterSpacing:".13em",lineHeight:1.2}}>MARCELL</p>{signature&&<p style={{fontSize:"var(--arcd-type-caption)",color:dark?"var(--arcd-text-secondary)":"var(--arcd-text-secondary)",lineHeight:1.5}}>Engenharia e construção</p>}</div>}
  </div>;
}
