export function providerVoice(voice:string) {
  if (voice === 'yulia') return {id:'voice_6b1fa895577081919d56665d525c9834'};
  if (voice === 'ivan') return {id:'voice_6b1fabc3861081918990ae529b5863f7'};
  if (voice === 'alexander') return {id:'voice_6b1efcd0cea08191ab2c5cbb04a016cf'};
  return voice;
}

const voices = ['alexander','ivan','yulia','meridian','stone','ripple','vesper','cinder','beacon','willow','quartz','gleam','delta'];
type Card = {buyer:boolean, technical:boolean, fields:{role:string}};

export function liveVoice(card:Card, requested:unknown) {
  if (typeof requested === 'string' && voices.includes(requested)) return requested;
  const role = card.fields.role;
  if (card.buyer) return 'ripple';
  if (/секретар|оператор офиса/i.test(role)) return 'gleam';
  if (/диспетчер/i.test(role)) return 'willow';
  if (/водител/i.test(role)) return 'beacon';
  if (/финансов.*директор|директор по финанс/i.test(role)) return 'ivan';
  if (/закупщик|отдел закупок|специалист по закупкам/i.test(role)) return 'yulia';
  if (/собственник|директор|владелец/i.test(role)) return 'vesper';
  if (card.technical) return 'stone';
  return 'meridian';
}

export function voiceStyle(voice:string) {
  if (voice === 'alexander') return ' Тебя зовут Александр. Говори только по-русски, о себе в мужском роде. Низкий, слегка хрипловатый голос мужчины около 45 лет. Спокойная разговорная манера, средний темп и естественные паузы. ';
  if (voice === 'ivan') return ' Тебя зовут Иван Васильевич. Говори только по-русски, о себе в мужском роде. Мужчина 48 лет, глубокий низкий баритон, уверенная сдержанная интонация, короткие фразы по делу, без вступлений. ';
  if (voice === 'yulia') return ' Тебя зовут Юлия. Говори только по-русски, о себе в женском роде. Женщина 30 лет, естественный женский голос среднего тембра. Деловая, вежливая, требовательная, говори чётко и живо. ';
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
