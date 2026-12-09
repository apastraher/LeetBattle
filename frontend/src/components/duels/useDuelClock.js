import { useEffect, useState } from 'react';

export default function useDuelClock(duel, interval=100) {
  const [clock,setClock]=useState(()=>({server:Date.parse(duel.servidor_ahora),local:Date.now()}));
  const [tick,setTick]=useState(Date.now());
  useEffect(()=>setClock({server:Date.parse(duel.servidor_ahora),local:Date.now()}),[duel.servidor_ahora]);
  useEffect(()=>{const timer=setInterval(()=>setTick(Date.now()),interval);return ()=>clearInterval(timer);},[interval]);
  return clock.server+Math.max(0,tick-clock.local);
}
