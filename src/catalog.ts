export type Role = 'resident'|'admin'|'guard'|'developer';
export const roles={resident:'Мешканець',admin:'Адміністратор',guard:'Охорона',developer:'Забудовник'};
export const brand={name:'NovaBudova Smart',mark:'NB',theme:{ink:'#18191D',gold:'#D4B483',milk:'#F5F2ED'},tenant:'novabudova',defaultComplex:'crystal'};
export const collections={
complexes:['Житлові комплекси','Building2','Назва ЖК','Локація','Статус',['Пілот','Активний','Планується']],
units:['Будинки та квартири','Building','Квартира або приміщення','Будинок / поверх / площа','Статус',['Заселено','Вільна','Заброньована']],
people:['Мешканці та персонал','Users','Демонстраційне ім’я','Квартира / посада','Статус',['Активний','Запрошено','Призупинено']],
roles:['Ролі та права доступу','ShieldCheck','Назва ролі','Перелік дозволів (демо)','Статус',['Активна','Призупинена']],
keys:['Цифрові ключі','KeyRound','Точка доступу','Зона доступу','Статус',['Активний','Вимкнено']],
cars:['Паркінг','CarFront','Номер авто','Паркомісце / модель','Статус',['Дозволено','Очікує','Заборонено']],
passes:['Гостьові перепустки','QrCode','Назва перепустки','Деталі візиту','Статус',['Активна','Використана','Скасована']],
tickets:['Сервісні заявки','Wrench','Тема заявки','Опис проблеми','Статус',['Нова','У роботі','Виконана','Закрита']],
bills:['Комунальні платежі','Wallet','Назва нарахування','Сума, грн','Статус',['До сплати','Сплачено']],
meters:['Показники лічильників','Gauge','Назва лічильника','Показник','Статус',['Подано','Прийнято']],
news:['Новини та сповіщення','Bell','Заголовок','Текст повідомлення','Статус',['Опубліковано','Чернетка']],
docs:['Документи','FolderClosed','Назва документа','Вміст документа','Статус',['Доступний','Чернетка']],
family:['Сімейний доступ','Users','Демонстраційне ім’я','Роль у квартирі','Статус',['Активний','Запрошено','Призупинено']],
market:['Маркетплейс послуг','ShoppingBag','Назва послуги','Опис і ціна','Статус',['Доступна','Недоступна']],
buyer:['Кабінет покупця','House','Етап придбання','Умови або наступний крок','Статус',['Планується','У процесі','Завершено']],
polls:['Голосування мешканців','Vote','Питання голосування','Опис пропозиції','Статус',['Відкрите','Закрите']],
devices:['Інтеграції обладнання','Cpu','Назва пристрою','Місце встановлення','Статус',['Онлайн','Офлайн','Обслуговування']],
events:['Журнал подій','ScrollText','Назва події','Деталі','Результат',['Симуляція','Зареєстровано']],
traffic:['Журнал в’їздів та виїздів','ListChecks','Номер авто','Напрямок / примітка','Статус',['Дозволено','Потрібна перевірка']],
incidents:['Інциденти','Siren','Назва інциденту','Опис ситуації','Статус',['Новий','У роботі','Закритий']],
settings:['Налаштування','Settings','Назва параметра','Значення','Статус',['Увімкнено','Вимкнено']],
parking:['Паркомісця','SquareParking','Номер місця','Рівень / призначення','Статус',['Зайняте','Вільне','Заброньоване','Пропонується в оренду','В оренді']],
warranty:['Гарантійні звернення','ShieldCheck','Звернення','Опис дефекту','Статус',['Нове','Огляд призначено','Усунено']],
reports:['Хід будівництва','HardHat','Етап або подія','Що зроблено','Статус',['Опубліковано','Чернетка']],
payments:['Графік платежів','Wallet','Платіж','Сума та дата','Статус',['Очікує','Сплачено']],
members:['Мешканці квартир','Users','Ім’я','Квартира · роль','Статус',['Запрошено','Очікує підтвердження','Підтверджено','Призупинено','Доступ завершено','Відхилено']]
} as const;
export type Collection=keyof typeof collections;
export type View=Collection|'home'|'call'|'concierge'|'analytics'|'guardAccess'|'gate'|'wicket'|'portfolio'|'power'|'apartment'|'residents';
export const nav:Record<Role,View[]> = {
resident:['home','apartment','keys','call','cars','passes','tickets','bills','meters','news','docs','market','concierge','buyer','polls'],
admin:['home','complexes','units','people','roles','keys','cars','parking','passes','tickets','bills','docs','news','devices','power','analytics','events','settings','meters','members','market','buyer','polls'],
guard:['home','gate','wicket','residents','traffic','passes','guardAccess','incidents','devices'],
developer:['home','portfolio','complexes','reports','payments','warranty','tickets','analytics','events']
};
export const special={home:['Огляд','LayoutDashboard'],call:['Відеодомофон','Video'],concierge:['ШІ-консьєрж','Sparkles'],analytics:['Аналітика','ChartNoAxesCombined'],guardAccess:['Двері та шлагбауми','DoorOpen'],gate:['Розпізнавання номерів','ScanLine'],wicket:['QR на хвіртці','QrCode'],portfolio:['Портфель ЖК','ChartNoAxesCombined'],power:['Світло й генератор','Zap'],apartment:['Моя квартира','House'],residents:['Перевірка мешканця','Users']} as const;
export type Row={id:string; complexId:string; name:string; detail:string; status:string; createdAt:string; updatedAt:string; expiresAt?:string; history?:{at:string;text:string}[]; meta?:Record<string,string>};
export type Power={off:boolean;since:string};
export type Data=Record<Collection,Row[]> & {votes:Record<string,'За'|'Проти'|'Утримуюсь'>;power:Record<string,Power>};
