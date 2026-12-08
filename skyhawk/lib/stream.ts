export function playerUrl(value: string): string {
  const url = new URL(value.trim());
  const host = url.hostname.toLowerCase();
  if (url.protocol !== "https:" || url.username || url.password || url.port ||
      !(host === "videodelivery.net" || host.endsWith(".videodelivery.net") ||
        host === "cloudflarestream.com" || host.endsWith(".cloudflarestream.com"))) {
    throw new Error("Use um link HTTPS de reprodução do Cloudflare Stream.");
  }
  const parts = url.pathname.split("/").filter(Boolean);
  if (!parts[0] || !/^[A-Za-z0-9_.-]+$/.test(parts[0]) ||
      !([1, 2, 3].includes(parts.length)) ||
      (parts.length === 2 && parts[1] !== "iframe") ||
      (parts.length === 3 && (parts[1] !== "manifest" || parts[2] !== "video.m3u8"))) {
    throw new Error("Cole o endereço do player (/iframe) ou do vídeo HLS (/manifest/video.m3u8).");
  }
  url.pathname = `/${parts[0]}/iframe`;
  url.hash = "";
  url.searchParams.set("autoplay", "true");
  url.searchParams.set("muted", "true");
  return url.toString();
}
export type Settings = {
  title: string; subtitle: string; channel: string; streamUrl: string;
  mode: string;
  enabled: boolean; eagleLogo: string; loginLogo: string; internalLogo: string; footerLogo: string;
};
export const defaults: Settings = {
  title: "INTELIGÊNCIA", subtitle: "Secretaria de Segurança Pública",
  channel: "Central de monitoramento", streamUrl: "", mode:"auto", enabled: false,
  eagleLogo: "/branding/skyhawk.jpeg", loginLogo: "/branding/prefeitura.png", internalLogo: "", footerLogo: "",
};
export const modes=[{id:"auto",label:"Automático"},{id:"iframe",label:"Player Cloudflare (iframe)"},{id:"hls",label:"HLS (.m3u8)"},{id:"dash",label:"MPEG-DASH (.mpd)"},{id:"mp4",label:"Vídeo direto (MP4 / WebM)"},{id:"whep",label:"WebRTC (WHEP)"}];
export function playbackSource(value:string,mode="auto"):{url:string;mode:string}{
  const url=new URL(value.trim());
  if(url.protocol!=="https:" || url.username || url.password)throw new Error("Use um endereço HTTPS de reprodução. RTMP e SRT são formatos de envio à Cloudflare.");
  let resolved=mode;
  if(mode==="auto"){
    if(url.pathname.endsWith('.m3u8'))resolved='hls';
    else if(url.pathname.endsWith('.mpd'))resolved='dash';
    else if(/\.(mp4|webm)$/i.test(url.pathname))resolved='mp4';
    else if(/\/whep\/?$/i.test(url.pathname))resolved='whep';
    else resolved='iframe';
  }
  if(!modes.some(m=>m.id===resolved))throw new Error('Formato de reprodução inválido.');
  if(resolved==='iframe')return {url:playerUrl(value),mode:resolved};
  return {url:url.toString(),mode:resolved};
}
