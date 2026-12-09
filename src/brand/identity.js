import reportMonogram from "../../public/brand/marcell/monogram-azul.svg?raw";

// Official MARCELL identity. Internal arcd storage/API namespaces remain compatible.
export const BRAND = Object.freeze({name:"MARCELL",shortName:"MRC",signature:"Engenharia e construção",fullLogo:"/brand/marcell/full-azul.svg",fullLogoOnDark:"/brand/marcell/full-ouro.svg",monogram:"/brand/marcell/monogram-azul.svg",monogramOnDark:"/brand/marcell/monogram-ouro.svg",emblemOnDark:"/brand/marcell/emblem-ouro.svg",icon:"/brand/marcell/icon-192.png"});
// Incorpora o mesmo monograma oficial para HTML e prévias independentes de rede.
export const MARCELL_LOGO = `data:image/svg+xml,${encodeURIComponent(reportMonogram.trim())}`;
