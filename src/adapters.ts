/** Simulator contracts only. No SDKs, endpoints, credentials, networking or physical control. */
export interface IntercomAdapter {incoming():Promise<{label:string;mode:'simulation'}>;}
export interface PlateAdapter {recognize(sample:string):Promise<{plate:string;mode:'simulation'}>;}
export interface AccessAdapter {simulateOpening(label:string):Promise<{label:string;mode:'simulation'}>;}
const delay=()=>new Promise<void>(resolve=>setTimeout(resolve,220));
export const basIp:IntercomAdapter={async incoming(){await delay();return {label:'Лобі · будинок 2',mode:'simulation'}}};
export const anpr:PlateAdapter={async recognize(sample){await delay();return {plate:sample.trim().toUpperCase(),mode:'simulation'}}};
export const access:AccessAdapter={async simulateOpening(label){await delay();return {label,mode:'simulation'}}};
