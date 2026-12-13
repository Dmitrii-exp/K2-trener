export function providerVoice(voice:string) {
  return voice === 'alexander' ? {id:'voice_6b1efcd0cea08191ab2c5cbb04a016cf'} : voice;
}

const voices = ['alexander','meridian','stone','ripple','vesper','cinder','beacon','willow','quartz','gleam','delta'];
type Card = {buyer:boolean, technical:boolean, fields:{role:string}};

export function liveVoice(card:Card, requested:unknown) {
  if (typeof requested === 'string' && voices.includes(requested)) return requested;
  const role = card.fields.role;
  if (card.buyer) return 'ripple';
  if (/секретар|оператор офиса/i.test(role)) return 'gleam';
  if (/диспетчер/i.test(role)) return 'willow';
  if (/водител/i.test(role)) return 'beacon';
  if (/собственник|директор|владелец/i.test(role)) return 'vesper';
  if (card.technical) return 'stone';
  return 'meridian';
}

export function voiceStyle(voice:string) {
  if (voice === 'alexander') return ' Говори только по-русски, о себе в мужском роде. Естественное произношение носителя русского языка из России. Низкий, слегка хрипловатый голос мужчины около 45 лет. Спокойная разговорная манера, средний темп, естественные паузы, без дикторской подачи. ';
  const gender = ['gleam','willow','quartz','delta'].includes(voice) ? 'женском' : 'мужском';
  return ' Говори о себе в '+gender+' роде. Сохраняй естественное русское произношение.';
}

export async function createLiveSession(send:(model:string)=>Promise<Response>) {
  let model = 'gpt-live-1.1';
  let response = await send(model);
  if ([400,403,404].includes(response.status)) {
    const error = (await response.clone().json().catch(()=>null))?.error;
    if (['model_not_found','unsupported_model','model_not_available'].includes(error?.code)
        || (error?.param==='model' && /not supported|not available|not have access/i.test(error?.message||''))) {
      model = 'gpt-live-1';
      response = await send(model);
    }
  }
  return {response,model};
}
