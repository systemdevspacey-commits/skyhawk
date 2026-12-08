import {useEffect,useRef,useState} from 'react';
import {AlertCircle,LoaderCircle,RefreshCw} from 'lucide-react';
import {playbackSource} from '../lib/stream';
export default function Player({url,mode,title}:{url:string;mode:string;title:string}){
const video=useRef<HTMLVideoElement>(null),[error,setError]=useState(''),[loading,setLoading]=useState(true),[retry,setRetry]=useState(0);
const source=playbackSource(url,mode);
useEffect(()=>{
  setError('');setLoading(true);if(source.mode==='iframe')return;
  const element=video.current!;let disposed=false;let cleanup=()=>{};const controller=new AbortController();
  const timer=setTimeout(()=>{if(!disposed){setLoading(false);setError('O sinal não respondeu. Verifique se a transmissão está ativa e se o link ainda é válido.');}},25000);
  const ready=()=>{clearTimeout(timer);setLoading(false);setError('');};
  const fail=()=>{clearTimeout(timer);setLoading(false);setError('Não foi possível reproduzir o sinal. Verifique o link, a transmissão de origem e a permissão de reprodução neste domínio.');};
  element.addEventListener('playing',ready);element.addEventListener('error',fail);
  async function start(){
    if(source.mode==='hls'){
      if(element.canPlayType('application/vnd.apple.mpegurl')){element.src=source.url;}
      else{const {default:Hls}=await import('hls.js');if(disposed)return;if(!Hls.isSupported())throw new Error('Navegador sem suporte a HLS.');const hls=new Hls();cleanup=()=>hls.destroy();hls.on(Hls.Events.ERROR,(_event,data)=>{if(data.fatal)fail();});hls.loadSource(source.url);hls.attachMedia(element);}
    }else if(source.mode==='dash'){
      const dash=await import('dashjs');if(disposed)return;const player=dash.MediaPlayer().create();cleanup=()=>player.reset();player.on(dash.MediaPlayer.events.ERROR,fail);player.initialize(element,source.url,true);
    }else if(source.mode==='whep'){
      const peer=new RTCPeerConnection();let sessionUrl='';cleanup=()=>{peer.close();if(sessionUrl)fetch(sessionUrl,{method:'DELETE',keepalive:true}).catch(()=>{});};
      const media=new MediaStream();element.srcObject=media;peer.addTransceiver('video',{direction:'recvonly'});peer.addTransceiver('audio',{direction:'recvonly'});peer.ontrack=e=>media.addTrack(e.track);peer.onconnectionstatechange=()=>{if(peer.connectionState==='failed')fail();};
      await peer.setLocalDescription(await peer.createOffer());
      if(peer.iceGatheringState!=='complete')await new Promise<void>(resolve=>{const timeout=setTimeout(resolve,2500);peer.addEventListener('icegatheringstatechange',()=>{if(peer.iceGatheringState==='complete'){clearTimeout(timeout);resolve();}});});
      if(disposed)return;
      const response=await fetch(source.url,{method:'POST',headers:{'Content-Type':'application/sdp'},body:peer.localDescription?.sdp,signal:controller.signal});
      if(!response.ok)throw new Error('O endpoint WHEP não respondeu.');
      const location=response.headers.get('Location');if(location){const target=new URL(location,source.url);if(target.protocol==='https:'&&target.origin===new URL(source.url).origin)sessionUrl=target.href;}
      await peer.setRemoteDescription({type:'answer',sdp:await response.text()});
    }else element.src=source.url;
    if(!disposed)element.play().catch(()=>{setLoading(false);});
  }
  start().catch(()=>{if(!disposed)fail();});
  return()=>{disposed=true;clearTimeout(timer);controller.abort();cleanup();element.pause();element.removeAttribute('src');element.srcObject=null;element.load();element.removeEventListener('playing',ready);element.removeEventListener('error',fail);};
},[source.url,source.mode,retry]);
if(source.mode==='iframe')return <iframe title={title} src={source.url} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen/>;
return <div className="native-player"><video ref={video} controls autoPlay muted playsInline aria-label={title}/>{loading&&!error&&<div className="player-overlay"><LoaderCircle className="spin"/><span>Conectando ao sinal...</span></div>}{error&&<div className="player-overlay"><AlertCircle/><p>{error}</p><button className="outline-button" onClick={()=>setRetry(v=>v+1)}><RefreshCw size={15}/> Reconectar</button></div>}</div>;
}
