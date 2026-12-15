import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import SiteLayout from '../components/SiteLayout.jsx';
import PracticePanels from '../components/PracticePanels.jsx';
import ExerciseStatement from '../components/ExerciseStatement.jsx';
import SubmissionResult, { verdictLabels } from '../components/SubmissionResult.jsx';
import EditorHelp from '../components/EditorHelp.jsx';
import { duelRequest } from '../api/duelos.js';
import { getExercise } from '../api/ejercicios.js';
import { profileRequest } from '../api/perfil.js';
import DuelPresentation from '../components/duels/DuelPresentation.jsx';
import DuelActivity from '../components/duels/DuelActivity.jsx';
import DuelResult from '../components/duels/DuelResult.jsx';
import useDuelClock from '../components/duels/useDuelClock.js';
import useDuelExit from '../components/duels/useDuelExit.jsx';
import RankedSearch from '../components/duels/RankedSearch.jsx';
import { auth } from '../api/auth.js';

const JavaEditor=lazy(()=>import('../components/JavaEditor.jsx'));
const starter='import java.util.Scanner;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner entrada = new Scanner(System.in);\n        // Escribe aquí tu solución.\n    }\n}\n';

function DuelPlayArea({duel,user,onRefresh,connected}) {
  const now=useDuelClock(duel,250);
  if(duel.estado==='en_curso'&&now<Date.parse(duel.inicio))return <DuelPresentation duel={duel} user={user}/>;
  return <><DuelActivity duel={duel} user={user} connected={connected}/><DuelWorkspace duel={duel} user={user} onRefresh={onRefresh}/></>;
}

function DuelWorkspace({duel,user,onRefresh}) {
  const key=`leetbattle:duelo:${user.id}:${duel.codigo}:java`;
  const [initial]=useState(()=>{try{return localStorage.getItem(key)??starter;}catch{return starter;}});
  const [code,setCode]=useState(initial);
  const [saved,setSaved]=useState(true);
  const [exercise,setExercise]=useState(null);
  const [preferences,setPreferences]=useState(null);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [attempt,setAttempt]=useState(0);
  const [now,setNow]=useState(Date.now());
  const sending=useRef(false);
  useEffect(()=>{
    const controller=new AbortController();setError('');
    Promise.all([getExercise(duel.ejercicio_id,controller.signal),profileRequest('',undefined,controller.signal)])
      .then(([e,{profile}])=>{if(!controller.signal.aborted){setExercise(e);setPreferences(profile.editor);}})
      .catch(e=>{if(!controller.signal.aborted)setError(e.message);});
    return ()=>controller.abort();
  },[duel.ejercicio_id,attempt]);
  useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),500);return ()=>clearInterval(timer);},[]);
  const [clock,setClock]=useState(()=>({server:Date.parse(duel.servidor_ahora),local:Date.now()}));
  useEffect(()=>setClock({server:Date.parse(duel.servidor_ahora),local:Date.now()}),[duel.servidor_ahora]);
  const serverNow=clock.server+(now-clock.local);
  const started=!!duel.fin||serverNow>=Date.parse(duel.inicio);
  const seconds=Math.max(0,Math.floor(((duel.fin?Date.parse(duel.fin):serverNow)-Date.parse(duel.inicio))/1000));
  const pending=duel.envios.some(s=>s.veredicto==='pendiente');
  async function submit(){
    if(sending.current||pending||!started||duel.estado!=='en_curso'||!code.trim())return;
    sending.current=true;setBusy(true);setError('');
    try {await duelRequest(`/${duel.codigo}/envios`,{lenguaje:'java',codigo:code});await onRefresh();}
    catch(e){setError(e.message);}finally{sending.current=false;setBusy(false);}
  }
  function change(value){setCode(value);try{localStorage.setItem(key,value);setSaved(true);}catch{setSaved(false);}}
  return <>
    <div className="duel-clock" role="timer">{started?`${duel.fin?'Duración del duelo':'Tiempo transcurrido'}: ${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')} · ${duel.fin?'Finalizado':'Sin límite de tiempo'}`:`La partida empieza en ${Math.max(1,Math.ceil((Date.parse(duel.inicio)-serverNow)/1000))} segundos`}</div>
    {!exercise||!preferences?<section className="workspace-panel catalog-message">{error?<><p role="alert" className="form-error">{error}</p><button className="secondary-button" onClick={()=>setAttempt(a=>a+1)}>Volver a intentar</button></>:<p role="status">Preparando el ejercicio y tu editor…</p>}</section>:
      <PracticePanels userId={user.id} preferences={preferences} renderStatement={handle=><section className="workspace-panel statement-panel">
        <div className="workspace-panel-heading"><div className="panel-title">{handle}<h2>{exercise.titulo}</h2></div></div><div className="statement-body"><ExerciseStatement exercise={exercise}/></div>
      </section>} renderSolution={handle=><div className="solution-column"><section className="workspace-panel">
        <div className="workspace-panel-heading"><div className="panel-title">{handle}<h2>Tu solución</h2></div><span>Java 21</span></div>
        <div className="editor-filebar"><span>Main.java</span><span>{saved?'Borrador en este navegador':'Borrador sin guardar'}</span></div>
        <Suspense fallback={<p className="catalog-message" role="status">Cargando editor…</p>}><JavaEditor initialValue={initial} onChange={change} onSubmit={submit} preferences={preferences}/></Suspense>
        <div className="editor-actions"><p id="editor-help">Usa la clase <code>Main</code> y entrada y salida estándar. Esc y después Tab permite salir del editor.</p><EditorHelp/>
          <p>2 s por prueba · 256 MiB · Código hasta 32 KiB</p>{!saved&&<p role="status" className="form-error">No se puede guardar el borrador. Copia el código antes de salir.</p>}
          {error&&<p className="form-error" role="alert">{error}</p>}
          <button className="primary-button bg-lb-accion text-lb-sobre-accion" disabled={busy||pending||!started||duel.estado!=='en_curso'||!code.trim()} onClick={submit}>{busy?'Enviando…':pending?'Esperando resultado…':'Enviar solución'}</button>
        </div></section><div className="workspace-panel"><SubmissionResult submission={duel.envios[0]}/></div>
      </div>}/>
    }
    {!!duel.envios.length&&<section className="workspace-panel duel-history"><h2>Tus envíos en este duelo</h2><ul>{duel.envios.map(s=><li key={s.id}>#{s.id} · {verdictLabels[s.veredicto]}{s.diagnostico&&<details><summary>Mensajes del compilador</summary><pre><code>{s.diagnostico}</code></pre></details>}</li>)}</ul></section>}
  </>;
}

export default function DuelsPage({user,onLogout,onUserChange}) {
  const {code}=useParams();const navigate=useNavigate();
  const location=useLocation();
  const [duel,setDuel]=useState(null),[rooms,setRooms]=useState([]),[error,setError]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[connected,setConnected]=useState(false),[attempt,setAttempt]=useState(0);
  const [difficulty,setDifficulty]=useState('facil'),[joinCode,setJoinCode]=useState('');
  const [queue,setQueue]=useState(null);
  const exit=useDuelExit(duel,setDuel,queue,()=>setQueue(null));
  function searchState(state){
    if(state.codigo){
      if(exit.isBlocking())return;
      exit.allowNavigation();setQueue(null);navigate(`/duelos/${state.codigo}`);
    }else setQueue(state);
  }
  useEffect(()=>{
    if(duel?.modalidad!=='clasificatoria'||duel?.estado!=='finalizado')return;
    let active=true;
    auth.me().then(({user})=>{if(active)onUserChange?.(user);}).catch(()=>{});
    return ()=>{active=false;};
  },[duel?.codigo,duel?.estado,onUserChange]);
  useEffect(()=>{document.title=code?'Duelo 1v1 · LeetBattle':'Duelos · LeetBattle';},[code]);
  async function refresh(){const data=await duelRequest(`/${code}`);setDuel(data.duelo);}
  useEffect(()=>{
    const controller=new AbortController();let ws,retry,timer,active=true;
    setLoading(true);setDuel(null);setError('');setConnected(false);if(code)setQueue(null);
    function cancelled(){if(exit.isConfirming())return;exit.allowNavigation();navigate('/duelos',{replace:true,state:{notice:'La sala ya no está disponible.'}});}
    async function load(){try{const data=await duelRequest(code?`/${code}/presencia`:'',code?{}:undefined,controller.signal);if(!active)return;if(code){if(data.duelo.estado==='cancelado'){cancelled();return;}setDuel(data.duelo);}else{const current=data.salas.find(r=>['en_espera','en_curso'].includes(r.estado));if(current){exit.allowNavigation();navigate(`/duelos/${current.codigo}`,{replace:true});return;}setRooms(data.salas);setQueue(data.clasificatoria);}setError('');}catch(e){if(active){if(code&&e.status===404){cancelled();return;}setError(e.message);}}finally{if(active)setLoading(false);}}
    function connect(){
      if(!active)return;
      ws=new WebSocket(`${window.location.protocol==='https:'?'wss:':'ws:'}//${window.location.host}/api/duelos/${code}/events`);
      ws.onopen=()=>{if(active){setConnected(true);load();}};
      ws.onmessage=e=>{if(active){try{const data=JSON.parse(e.data);if(data.cancelado||data.duelo?.estado==='cancelado'){cancelled();return;}setDuel(data.duelo);setError('');}catch{load();}}};
      ws.onclose=()=>{if(active){setConnected(false);load();retry=setTimeout(connect,2500);}};
      ws.onerror=()=>ws.close();
    }
    load();if(code){connect();timer=setInterval(load,5000);}
    return ()=>{active=false;controller.abort();clearTimeout(retry);clearInterval(timer);ws?.close();};
  },[code,attempt]);
  async function action(path,body){if(busy)return;setBusy(true);setError('');try{const data=await duelRequest(path,body);if(code){setDuel(data.duelo);}else navigate(`/duelos/${data.duelo.codigo}`);}catch(e){setError(e.message);}finally{setBusy(false);}}
  const winner=duel?.jugadores.find(p=>p.id===duel.ganador_id);
  const finished=duel&&['finalizado','cancelado'].includes(duel.estado);
  return <SiteLayout user={user} onLogout={onLogout} beforeLogout={exit.beforeLogout}><main id="contenido" className="exercises-content practice-content" tabIndex={-1}>
    <div className="catalog-heading"><div><p className="hero-eyebrow">Dos jugadores. El mismo desafío.</p><h1>{code?(duel?.modalidad==='clasificatoria'?'Duelo clasificatorio':'Duelo 1v1'):'Duelos'}</h1><p>Juega una clasificatoria para ganar puntos o invita a alguien a una partida casual. Sin límite de tiempo.</p></div>{code&&<Link className="secondary-button" to="/duelos">{finished?'Volver a duelos':'Salir de la sala'}</Link>}</div>
    {!code&&location.state?.notice&&<p role="status" className="duel-lobby-notice">{location.state.notice}</p>}
    {error&&<div className="workspace-panel catalog-message duel-error"><p role="alert" className="form-error">{error}</p><button className="secondary-button" onClick={()=>setAttempt(a=>a+1)}>Volver a intentar</button></div>}
    {loading?<p role="status">Cargando salas…</p>:!code?<>
      <RankedSearch queue={queue} onState={searchState} disabled={busy}/>
      <div className="duel-lobby"><section className="workspace-panel duel-card"><h2>Crear una sala</h2><p>Partida casual por invitación, sin ganar ni perder puntos. El ejercicio se muestra cuando entra tu rival.</p>
        <div className="field"><label htmlFor="duel-difficulty">Dificultad</label><select id="duel-difficulty" value={difficulty} onChange={e=>setDifficulty(e.target.value)}><option value="facil">Fácil</option><option value="media">Media</option><option value="dificil">Difícil</option></select></div>
        <button className="secondary-button" disabled={busy||queue?.buscando} onClick={()=>action('',{dificultad:difficulty})}>Crear sala</button></section>
      <section className="workspace-panel duel-card"><h2>Unirse a una sala</h2><p>Pide a otro jugador el código para una partida casual. No afecta a la clasificación.</p><form onSubmit={e=>{e.preventDefault();action('/unirse',{codigo:joinCode});}}><div className="field"><label htmlFor="duel-code">Código de sala</label><input id="duel-code" value={joinCode} onChange={e=>setJoinCode(e.target.value.toUpperCase())} maxLength={12} minLength={12} pattern="[A-Fa-f0-9]{12}" required autoComplete="off" spellCheck={false}/></div><button className="secondary-button" disabled={busy||queue?.buscando}>Unirse a la sala</button></form></section></div>
      <section className="workspace-panel duel-card"><h2>Tus salas recientes</h2>{rooms.length?<ul>{rooms.map(r=><li key={r.codigo}><Link className="text-link" to={`/duelos/${r.codigo}`}>{r.codigo}</Link> · {r.modalidad==='clasificatoria'?'Clasificatoria':'Casual'} · {({en_espera:'Esperando rival',en_curso:'En curso',finalizado:'Finalizado',cancelado:'Cancelado'})[r.estado]}</li>)}</ul>:<p>Todavía no has participado en un duelo.</p>}</section>
      <section className="duel-rules"><h2>Cómo se juega</h2><p>Gana el primer envío correcto recibido por el servidor. Los envíos anteriores pendientes se revisan antes de decidir el ganador. Las salas por invitación son casuales y no cambian los puntos.</p><details><summary>Puntos y reglas de las clasificatorias</summary><p>Entre rivales iguales se ganan o pierden 25 puntos. La cantidad varía entre 5 y 45: ganar a un rival más fuerte da más puntos; perder contra él resta menos. Rendirse cuenta como derrota normal. Tu puntuación nunca baja de cero.</p><p>Si pierdes la conexión, tienes 60 segundos para volver. Si no vuelves, pierdes los puntos de la derrota más 10 de penalización. El rival conectado recibe el 25 % de la recompensa normal, redondeado. Si ninguno vuelve, ambos reciben una penalización y no hay ganador.</p><p>Se priorizan rivales de puntuación cercana. Si alguno lleva 20 segundos esperando, la búsqueda permite cualquier rango y elige el rival disponible más cercano. Cancelar antes de encontrar rival no resta puntos.</p></details></section>
    </>:duel&&<>
      {finished&&<DuelResult duel={duel} user={user}/>}
      <section className="workspace-panel duel-status"><div><span className="ranking-meta">{duel.modalidad==='clasificatoria'?'Clasificatoria · Con puntos':'Casual · Sin puntos'} · Código de sala</span><strong className="duel-room-code">{duel.codigo}</strong><p>{duel.jugadores.map(p=>p.alias+(p.id===String(user.id)?' (tú)':'')).join(' contra ')}</p></div>
        <div><p role="status">{finished?(duel.estado==='cancelado'?'Sala cancelada':duel.motivo==='doble_desconexion'?'Sin ganador: ambos jugadores se han desconectado':`Ganador: ${winner?.alias||'Sin ganador'}${duel.motivo==='abandono'?' por abandono del rival':duel.motivo==='desconexion'?' por desconexión del rival':''}`):duel.estado==='en_espera'?'Esperando a que se una tu rival…':Date.parse(duel.servidor_ahora)<Date.parse(duel.inicio)?'Preparando el duelo':'Partida en curso'}</p><p className="field-hint">{connected?'Conexión en tiempo real activa':'Reconectando… Se intentará recuperar la partida automáticamente.'}</p>
          {!finished&&<button className="secondary-button" disabled={busy} onClick={exit.ask}>{duel.estado==='en_espera'?'Cancelar sala':'Abandonar duelo'}</button>}</div>
      </section>
      {duel.estado==='en_espera'?<section className="workspace-panel catalog-message"><h2>Invita a otro jugador</h2><p>Comparte el código de arriba. Tu rival puede introducirlo en Duelos → Unirse a una sala. Podrás volver aquí desde tus salas recientes.</p></section>:duel.ejercicio_id&&<DuelPlayArea key={`${duel.codigo}:${user.id}`} duel={duel} user={user} onRefresh={refresh} connected={connected}/>}
    </>}
    {exit.confirmation}
  </main></SiteLayout>;
}
