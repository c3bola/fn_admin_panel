import { CollectionPage } from '../bots/fortcards/collection-pages';

export interface HelpLink { label: string; route: string; query?: Record<string, string> }
export interface HelpQuestion { id: string; question: string; /** Passos, quando a resposta é um caminho a seguir. */ steps?: string[]; notes?: string[]; links?: HelpLink[] }
export interface HelpTopic { title: string; questions: HelpQuestion[] }

const collection = (label: string, page: CollectionPage = 'cards'): HelpLink => ({ label, route: `/bots/fortcards/colecao/${page}` });
const SITES: HelpLink = { label: 'Abrir Sites', route: '/ferramentas/sites' };
const FABRIC: HelpLink = { label: 'Abrir o Fabric', route: '/ferramentas/fabric' };

/** Perguntas dos SuperAdmins. Ao mudar uma tela citada aqui, mude a resposta junto. */
export const HELP_TOPICS: HelpTopic[] = [
  {
    title: 'Sites e aparência',
    questions: [
      {
        id: 'trocar-logo', question: 'Onde troco o logo dos sites?',
        steps: ['Abra Ferramentas > Sites e desça até “Logos”.', 'No site desejado (Painel, Elementário ou FortCards), escolha “Comunidade”, “FortCards” ou envie outra imagem.'],
        notes: ['Só SuperAdmins veem essa parte.', 'Muda no menu, no rodapé, no login e no ícone da aba, na próxima vez que a página for aberta.', 'O FNBR Awards tem o próprio logo e não muda aqui.'],
        links: [SITES],
      },
      {
        id: 'modelo-no-site', question: 'Como escolho o modelo do Fabric que aparece no site?',
        steps: ['No Fabric, abra ou copie um modelo de card ou de combo, ajuste e clique em “Publicar”.', 'Clique em “Usar no site”, no alto do Fabric, ou escolha o modelo em Ferramentas > Sites.'],
        notes: ['As imagens são desenhadas de novo aos poucos. Até a nova ficar pronta, o site mostra a anterior.', 'Para voltar, escolha a opção “(padrão)” em Sites.', 'Um card com modelo próprio (especial) mantém o dele.'],
        links: [SITES, FABRIC],
      },
      {
        id: 'modelo-no-bot', question: 'E o modelo que o bot envia no Telegram?',
        steps: ['Abra o bot, entre em Recursos e escolha o comando.', 'Na aba Resposta, mude o campo “Modelo do Fabric.js”.'],
        notes: ['A escolha do bot e a do site são separadas: mudar uma não muda a outra.', 'Só aparecem modelos já publicados.'],
      },
      {
        id: 'emoji-premium', question: 'Como uso emojis premium nos textos dos bots?',
        steps: ['Quem tem Telegram Premium envia ao GuardaOi “/registraemoji” e um emoji. O pacote inteiro é registrado.', 'No editor da mensagem, clique em “Emoji” e escolha. Onde não houver o botão, copie o código em Ferramentas > Emojis premium e cole no texto.'],
        notes: ['Só funciona nos bots cujo dono tem Telegram Premium, no privado e em grupos. Em canais aparece o emoji comum.', 'A prévia do painel mostra o emoji comum.', 'Excluir um emoji da lista não muda os textos que já o usam.'],
        links: [{ label: 'Abrir Emojis premium', route: '/ferramentas/emojis' }],
      },
      {
        id: 'salvar-publicar', question: 'Salvei no Fabric e nada mudou. Por quê?',
        notes: ['“Salvar” só guarda uma versão nova. O que está no ar muda quando você clica em “Publicar”.', 'Para voltar atrás, abra a versão anterior na lista de versões e publique-a.'],
        links: [FABRIC],
      },
      {
        id: 'marca-dagua', question: 'Como coloco uma marca d’água nas imagens?',
        steps: ['No Fabric, abra o modelo e clique em “Marca d’água”.', 'Ligue, escolha um texto ou uma imagem, a posição, o tamanho e a transparência. A prévia já mostra o resultado.', 'Use “Aplicar em outros modelos” para repetir a mesma marca, salve e publique.'],
        notes: ['Ela é desenhada por cima da imagem final, no bot e nos sites, e faz parte da versão do modelo.', 'O card que o site desenha sozinho, sem um modelo do Fabric, não tem marca.'],
        links: [FABRIC],
      },
      {
        id: 'copiar-entre-bots', question: 'Como copio um modelo do Fabric para outro bot?',
        steps: ['No Fabric do bot de origem, abra o modelo e clique em copiar.', 'Escolha o bot de destino. Se os bots forem diferentes, escolha também qual modelo de lá dá os dados.', 'Abra a cópia, confira as camadas e publique.'],
        notes: ['Os campos são ligados sozinhos pelo significado: o nome da skin vira o nome do card.', 'Um texto sem par no outro bot fica fixo e com “(sem campo)” no nome da camada. Uma imagem sem par sai.'],
        links: [FABRIC],
      },
    ],
  },
  {
    title: 'FortCards: quem recebe cada skin',
    questions: [
      {
        id: 'quem-recebe', question: 'Como defino quais skins cada grupo de jogadores pode receber?',
        steps: ['Na Coleção de Cards do FortCards, página Cards, filtre e selecione as skins, uma a uma ou com “Selecionar todos”.', 'Na barra que aparece embaixo, escolha “Definir quem recebe”, o grupo, e confirme.', 'Para escolher mais de um grupo, abra o card e marque-os em “Quem pode receber”.'],
        notes: ['Sem nenhum card marcado, a ação vale para todas as páginas do filtro. O painel mostra a quantidade antes de confirmar.', 'A regra vale para pacotinhos, loja e trocas. Quem já tem o card continua com ele.'],
        links: [collection('Abrir os cards')],
      },
      {
        id: 'criar-grupo', question: 'Como crio um grupo de jogadores?',
        steps: ['Na página Cards, clique em “Quem pode receber”.', 'Dê um nome ao grupo, clique em “Criar” e adicione as pessoas pelo nome.'],
        notes: ['“Todos os jogadores”, “Membros do Clubinho” e um grupo para cada plano já existem e se atualizam sozinhos.', 'Um grupo que ainda tem cards não pode ser excluído, para que eles não abram para todos sem querer.'],
        links: [collection('Abrir os cards')],
      },
      {
        id: 'skins-do-clube', question: 'As skins do Clube do Fortnite são só para o Clubinho?',
        notes: [
          'Sim, é a regra automática: elas saem pelo /clube (ou pelo botão do site), só para quem tem assinatura ativa, e só podem ser trocadas entre dois assinantes.',
          'A quantidade por mês fica em cada plano do Clubinho. Um plano com o benefício “Skins do Clube no FortCards” desligado não recebe nenhuma.',
          'Se você liberar uma delas para “Todos os jogadores” ou para um grupo seu, ela também passa a sair no /card para essas pessoas.',
          'Elas nunca aparecem na loja da coleção.',
        ],
        links: [{ label: 'Abrir o Clubinho', route: '/vip' }],
      },
      {
        id: 'skins-por-plano', question: 'Como libero skins do Clube diferentes para cada plano?',
        steps: ['Em Clubinho > Planos, edite o plano: ligue “Skins do Clube no FortCards” e diga quantas por mês.', 'Na aba Skins do Clube, marque em cada skin os planos que podem recebê-la.', 'Para várias de uma vez, marque as skins à esquerda, escolha o plano e clique em “Aplicar”.'],
        notes: ['Uma skin sem escolha continua valendo para todos os planos.', 'Também dá para fazer pela página Cards do FortCards, em “Definir quem recebe”.', 'Mudar um plano só vale agora para quem já assina se você marcar “Aplicar a quem já assina”.'],
        links: [{ label: 'Abrir as skins por plano', route: '/vip/planos', query: { aba: 'skins' } }, collection('Abrir os cards')],
      },
      {
        id: 'entregar-card', question: 'Como entrego um card específico para uma pessoa?',
        steps: ['Na página Jogadores, clique em “Entregar card”. Também dá para abrir a pessoa, ou o próprio card, e entregar por lá.', 'Escolha a pessoa, o card e a quantidade.', 'Escreva uma mensagem, se quiser, e clique em “Entregar”.'],
        notes: ['A entrega ignora as regras de quem pode receber e funciona até com cards fora dos pacotinhos.', 'O aviso no Telegram só chega a quem já abriu o bot. O card entra no álbum de qualquer forma.', 'O histórico, com o nome de quem entregou, fica na ficha do jogador.'],
        links: [collection('Abrir os jogadores', 'players')],
      },
      {
        id: 'dar-moedas', question: 'Como dou cupons, estrelas ou V-Bucks?',
        steps: ['Na página Jogadores, abra a pessoa.', 'Escolha a moeda e a quantidade e clique em “Aplicar”. Um número negativo retira.'],
        notes: ['O lançamento fica no extrato com o seu nome.'],
        links: [collection('Abrir os jogadores', 'players')],
      },
    ],
  },
  {
    title: 'FortCards: catálogo e pacotinhos',
    questions: [
      {
        id: 'desfazer-cards', question: 'Alteraram muitos cards por engano. Dá para desfazer?',
        steps: ['Na página Cards do FortCards, clique em “Histórico”.', 'Ache a alteração pelo texto, pela pessoa ou pela hora e clique em “Desfazer”.'],
        notes: ['Cada card volta ao que era. Os que alguém mudou de novo depois ficam como estão.', 'Desfazer também entra no histórico, então dá para voltar atrás.', 'O número dos cards e os álbuns das pessoas nunca mudam. O histórico guarda 180 dias.'],
        links: [collection('Abrir os cards')],
      },
      {
        id: 'um-capitulo', question: 'Como deixo só um capítulo ou uma temporada disponível?',
        steps: ['Na página Cards, clique em “Eventos e grupos”.', 'Abra o capítulo e clique em “Deixar só este” na linha do capítulo ou da temporada.', 'Marque se quer manter as skins do Clube e confirme.'],
        notes: ['As skins novas do jogo passam a chegar como pendentes. Isso muda em Ajustes, “Skins novas do jogo”.', 'Para reabrir outro capítulo, use “Liberar” na linha dele.'],
        links: [collection('Abrir os cards')],
      },
      {
        id: 'agendar', question: 'Dá para agendar a entrada e a saída de cards?',
        steps: ['Na página Cards, filtre e selecione os cards. Na barra que aparece embaixo, escolha “Agendar”.', 'Preencha a data de entrada, a de saída ou as duas.'],
        notes: ['A lista de cards é fixada na criação: mudar o filtro depois não muda o agendamento.'],
        links: [collection('Abrir os cards')],
      },
      {
        id: 'situacoes', question: 'Por que um card não sai nos pacotinhos?',
        notes: [
          'Confira a situação dele: só os disponíveis saem. Os pendentes são skins sem lançamento ou nomes provisórios.',
          'Confira a origem: o /card sorteia os da Loja de Itens e o /estrela, os do Passe de Batalha.',
          'Confira “Quem pode receber” no card.',
        ],
        links: [collection('Abrir os cards')],
      },
      {
        id: 'chances', question: 'Qual é a chance de sair cada card?',
        steps: ['Na Coleção de Cards do FortCards, abra a página Chances.', 'Em “Totalmente aleatório”, todo card liberado tem a mesma chance. Em “Por raridade ou série”, defina a chance de cada uma e confira a coluna “chance real” antes de salvar.'],
        notes: ['A skin do Clube não segue essa tabela: primeiro saem as que a pessoa ainda não tem.', 'O site mostra as chances em vigor na página “Como jogar”, as de quem não assina. Um plano ou grupo que libera outras skins muda um pouco as de quem participa.'],
        links: [collection('Abrir as chances', 'chances')],
      },
      {
        id: 'cards-por-pacotinho', question: 'Como faço o pacotinho vir com mais de um card?',
        steps: ['Na Coleção de Cards do FortCards, abra a página Cards por pacotinho.', 'Em cada linha (quem não assina e cada plano do Clubinho), escolha “Fixa” e a quantidade, ou “Aleatória” com o mínimo e o máximo.', 'O cupom e a estrela têm quantidades separadas. Salve.'],
        notes: ['Exemplo: Clubinho Ouro fixo em 3, ou aleatório de 1 a 3, em que a quantidade é sorteada a cada pacotinho.', 'O pacotinho continua custando 1 cupom ou 1 estrela.', 'Os números de um plano só valem com o benefício “Mais cards por pacotinho no FortCards” ligado nele.', 'No bot, os cards além do primeiro são citados na legenda, e no privado as imagens deles também chegam. No site, eles aparecem todos juntos, com um texto de bônus.', 'O jeito de mostrar (lado a lado, em leque ou um de cada vez) e os textos do bônus ficam em FortCards > Efeitos.'],
        links: [collection('Abrir as quantidades', 'pack-cards')],
      },
      {
        id: 'missoes', question: 'Como crio missões que se repetem ou com data marcada?',
        steps: ['Na página Missões, crie a missão e escolha o que a pessoa precisa fazer: abrir pacotinhos, comprar na loja, evoluir, trocar, marcar cards, curtir álbuns e outras.', 'Em “Repetição e datas”, escolha se ela vale uma vez só ou volta a cada tantas horas, dias, semanas ou meses.', 'Preencha “Entra no ar em” e “Sai do ar em” para agendar, e deixe a missão ligada.'],
        notes: ['O que a pessoa fez antes de a missão entrar no ar não conta, também quando não há data de início. Para contar, ligue “Contar também o que já foi feito”. As missões criadas antes desta opção continuam contando.', 'Desligar e ligar de novo não apaga o progresso nem paga outra vez a quem já recebeu.', 'As missões que olham como a pessoa está agora, como ter 50 cards diferentes, valem uma vez só, e quem já cumpre recebe assim que elas entram no ar.', 'O aviso de missão nova sai quando ela entra no ar, e não quando é criada.'],
        links: [collection('Abrir as missões', 'quests')],
      },
      {
        id: 'missao-primeiros', question: 'Como dou um prêmio só para quem concluir a missão primeiro?',
        steps: ['Na página Missões, crie ou abra a missão e vá a “O que ela ganha”.', 'Em “Quem recebe?”, escolha “Só as primeiras” ou “As primeiras ganham mais”.', 'Diga quantas pessoas recebem, a moeda e a quantidade.'],
        notes: ['Cada prêmio sai uma única vez, mesmo em uma missão que se repete. Quem o leva não recebe também a recompensa comum.', 'Quem já tinha concluído a missão não concorre: o prêmio vai para quem concluir depois de você salvar.', 'Sem recompensa para as demais, a missão sai do ar quando os prêmios acabam.', 'Os nomes de quem levou aparecem na própria missão.'],
        links: [collection('Abrir as missões', 'quests')],
      },
      {
        id: 'missao-troca', question: 'Por que a troca de alguém não contou na missão?',
        steps: ['Na página Trocas, procure a pessoa e veja a troca. Os cards que não contam aparecem nela em amarelo.', 'Se faltar algum, entregue a recompensa em Jogadores, como bônus.'],
        notes: ['Cada card conta uma vez a cada 30 dias entre as mesmas duas pessoas. Basta um card novo entre elas para a troca contar.', 'Receber um card repetido entre as duas também não conta nas missões de receber skins.', 'Abrir uma troca ou um pedido conta depois de 1 hora aberto, ou quando alguém aceita. Depois disso, cancelar não tira o que já contou.', 'Propostas diretas e contrapropostas só contam quando são aceitas.'],
        links: [collection('Abrir as trocas', 'trades')],
      },
      {
        id: 'como-jogar', question: 'Como edito a página “Como jogar” do site?',
        steps: ['Na Coleção de Cards, abra a página Como jogar.', 'Abra uma parte para mudar o título, o texto e os itens. As setas mudam a ordem, e o botão esconde ou mostra.', 'Use “Nova parte” para criar uma seção sua, com textos, imagens e links, e salve.'],
        notes: ['Use as variáveis da lista, como {{copies}}, em vez de escrever os números: elas acompanham os ajustes.', 'Os treinos, as moedas e a tabela de chances são desenhados pelo site e ficam na parte de cada um.', '“Voltar ao texto original” desfaz as mudanças de uma parte.', 'O tutorial do bot é outro texto: fica em Comandos, no /ajuda.'],
        links: [collection('Abrir Como jogar', 'guide')],
      },
      {
        id: 'ordem-missoes', question: 'Como mudo a ordem das missões?',
        steps: ['Na página Missões, escolha em “Ordem”: pelo número de cada missão, crescente ou decrescente, ou pelas mais antigas ou mais novas.', 'O número é o campo “Número na ordem” de cada missão.'],
        notes: ['Vale no site e no /tarefas do bot assim que é escolhida.'],
        links: [collection('Abrir as missões', 'quests')],
      },
      {
        id: 'moedas', question: 'Como mudo o nome, a imagem ou o que cada moeda rende?',
        steps: ['Na Coleção de Cards do FortCards, abra a página Moedas.', 'Mude o nome, o plural, o ícone, a imagem e a descrição. Nas duas que abrem pacotinhos, escolha de onde vêm as skins. Salve.'],
        notes: ['O bot, o site e a página “Como jogar” mudam sozinhos.', 'Um texto que você escreveu em Comandos do bot não muda: confira se ele cita o nome antigo.'],
        links: [collection('Abrir as moedas', 'coins')],
      },
      {
        id: 'menu-site', question: 'Como escolho os cards da página inicial e os menus do site?',
        steps: ['Na Coleção de Cards do FortCards, abra a página Site.', 'Escolha até três cards para a abertura.', 'Escolha os links do menu superior e da barra lateral do computador. A prévia mostra como fica em cada tela.', 'Para o celular, monte a barra de baixo e, se quiser, ligue o menu lateral: ele já vem com as páginas do site, para você organizar, tirar ou colocar um link extra. Salve.'],
        notes: ['Se o menu superior tiver links demais, um aviso diz quais vão para o botão de menu da barra lateral quando a tela for pequena.', 'Ligar o menu lateral do celular só faz o botão “Menu” aparecer no fim da barra: os links dela continuam os mesmos.', 'Um lugar de card vazio é preenchido com um dos mais novos.'],
        links: [collection('Abrir o site', 'site')],
      },
      {
        id: 'numeros-inicio', question: 'Como mostro ou escondo os números da página inicial do site?',
        steps: ['Na Coleção de Cards do FortCards, página Ajustes, use “Números na página inicial do site” e salve.'],
        notes: ['São os totais de cards, colecionadores e trocas. Eles começam ocultos.'],
        links: [collection('Abrir os ajustes', 'settings')],
      },
      {
        id: 'inconsistencias', question: 'Como vejo se alguém recebeu cards ou moedas que não devia?',
        steps: ['Abra FortCards > Inconsistências. O sistema confere tudo a cada 6 horas, ou na hora em “Conferir agora”.', 'Em cada item, clique em “Decidir” e escolha em quais cards mexer.', 'Corrija, ou clique em “Ignorar, está certo assim”.'],
        notes: ['Nada é mudado sem a decisão de alguém da equipe, que fica registrada na auditoria.', '“Coleção de outra conta” aparece quando a mesma pessoa liga uma segunda conta do Google: a coleção dela não é mais somada sozinha.', 'Um item ignorado não volta. Dá para trazê-lo de novo em “Ignoradas”.'],
        links: [{ label: 'Abrir as inconsistências', route: '/fortcards/inconsistencias' }],
      },
      {
        id: 'uniao-contas', question: 'O que acontece quando alguém junta duas contas no FortCards?',
        notes: [
          'Telegram, Google e Twitch se ligam livremente, um de cada por conta. Com contas separadas, as duas viram uma: fica a que tem Telegram ou, sem ele, a que a pessoa está usando.',
          'O Clubinho vai junto. Se as duas assinarem, os dias que faltam se somam, cada um no plano em que foi pago.',
          'Na primeira vez de cada Google e de cada Twitch, os cards, o saldo e as evoluções das duas são somados. O saldo de boas-vindas e as missões que valem uma vez só contam uma vez.',
          'Se a pessoa já gastou nas duas o que só valia uma vez, a falta vira um item em Inconsistências, com o antes e o depois de cada conta. Isso não prova má-fé: compare os números antes de decidir.',
          'Um Google ou uma Twitch que já foi somado antes, ou que entra no lugar de outro, não soma nada sozinho: vira um item para a equipe decidir. A entrega devolve os cards; moedas e evoluções não voltam por ali. Para as moedas, dê um bônus em Jogadores.',
        ],
        links: [{ label: 'Abrir as inconsistências', route: '/fortcards/inconsistencias' }],
      },
      {
        id: 'conferir-origem', question: 'O que é “Conferir origem”?',
        notes: ['Uma skin que chegou no dia em que uma temporada começou pode ser do Passe de Batalha. Até alguém conferir, ela sai no /card como Loja de Itens.', 'Selecione as que são do passe e escolha “Mudar a origem”.'],
        links: [collection('Abrir os cards')],
      },
      {
        id: 'loja', question: 'De onde vem a loja da coleção?',
        notes: ['Ela acompanha a loja do jogo e mostra as skins que existem como card e estão disponíveis.', 'O preço é o da skin vendida sozinha. Uma skin vendida só em pacote, sem preço conhecido, não pode ser comprada. Você pode definir o preço no próprio card.'],
      },
      {
        id: 'album-ilustrado', question: 'Como edito os álbuns ilustrados?',
        steps: ['Abra FortCards > Álbuns para criar álbuns, mudar textos, ordem, efeitos e som.', '“Nova página” cria uma página no lugar que você escolher, na tela do álbum ou no Fabric do álbum.', 'O desenho de cada página fica em FortCards > Fabric do álbum. Publique a página para ela aparecer no site.', '“Ver a história” mostra o texto de todas as páginas em ordem.'],
        notes: ['Os álbuns do Capítulo 2, do Capítulo 3 e “Dentro do Loop” já vêm prontos, mas fora do ar. Confira os textos e ligue cada um na página dele.'],
        links: [{ label: 'Abrir os álbuns', route: '/fortcards/albuns' }],
      },
      {
        id: 'album-audio', question: 'Como coloco trilha sonora e narração no álbum?',
        steps: ['No álbum, ligue “Som” e envie a “Trilha sonora do álbum”. Ela toca em todas as páginas.', 'Para narrar, clique em “Adicionar narração” na página desejada, na tela do álbum, ou em “Narração” no Fabric do álbum.'],
        notes: ['Enquanto a narração fala, a trilha abaixa sozinha.', 'No site, cada pessoa controla o volume da trilha e da narração. No “Virar sozinho”, a página espera a narração terminar.'],
        links: [{ label: 'Abrir os álbuns', route: '/fortcards/albuns' }],
      },
      {
        id: 'album-clubinho', question: 'Como deixo páginas do álbum só para o Clubinho?',
        steps: ['Abra FortCards > Álbuns, escolha o álbum e vá até “Acesso do Clubinho”.', 'Escolha uma porcentagem, que bloqueia as últimas páginas, ou marque as páginas uma a uma. Escreva o aviso e salve.', 'Para abrir o álbum inteiro, escolha “Liberado para todos”.'],
        notes: ['Quem não assina vê a página borrada e o aviso. A imagem original não é enviada ao navegador dessa pessoa.', 'O “Bloqueio de cópia”, nos ajustes de cada álbum, vem desligado. Ligado, o site impede o botão direito, a cópia e a impressão, mas nenhum site consegue impedir uma captura feita pelo próprio aparelho.'],
        links: [{ label: 'Abrir os álbuns', route: '/fortcards/albuns' }],
      },
      {
        id: 'missao-canal', question: 'O que acontece com quem sai do canal de uma missão, ou deixa de segui-lo?',
        steps: ['No Telegram, o bot confere quem saiu em cerca de um minuto, quando é administrador do canal. No Telegram e na Twitch, todos são revistos a cada 6 horas.', 'A recompensa sai do saldo. Se já foi gasta, o card comprado com ela sai do álbum e fica bloqueado. O que ainda faltar é descontado dos próximos ganhos.', 'Quando a pessoa volta, tudo é devolvido.'],
        notes: ['Vale também para missões desativadas. Se o bot perder o acesso ao canal, ou o streamer desconectar o canal dele, ninguém é punido.', 'Na missão de seguir qualquer canal de quem assina o Clubinho, deixar de seguir não tira nada.', 'O extrato da pessoa, na página Jogadores, mostra a retirada e a devolução.'],
        links: [collection('Abrir as missões', 'quests')],
      },
      {
        id: 'missao-conectar-twitch', question: 'Por que uma missão de conectar contas aparece concluída para quem não fez nada?',
        steps: ['Na página Missões, abra a missão e confira o que a pessoa precisa fazer.', 'Para pedir a Twitch, escolha “Conectar a Twitch”: só ela conta.'],
        notes: ['“Conectar contas” conta qualquer login, e quem usa o bot já tem o Telegram. Com a quantidade 1, ela se conclui sozinha.', 'A missão de seguir um canal conclui na hora para quem já seguia o canal.', 'Quem já concluiu continua com a missão concluída e com a recompensa, mesmo que você mude o tipo dela. Para todos cumprirem de novo, crie outra.'],
        links: [collection('Abrir as missões', 'quests')],
      },
      {
        id: 'missao-twitch', question: 'Como crio uma missão de seguir um canal da Twitch?',
        steps: ['Peça para a pessoa ligar a Twitch na conta do site, abrir Conta > Streamer, ativar “Sou streamer” e tocar em “Permitir a conferência”.', 'Na página Missões, crie a missão “Seguir canais da Twitch” e escolha o canal na lista.', 'Salve ativa. O link da missão, no site, abre direto o canal.'],
        notes: ['O canal pode ser de quem não assina o Clubinho, e não precisa ser Afiliado.', 'A Twitch só diz quem segue um canal ao dono dele: por isso a permissão é necessária.', 'Sem escolher um canal, valem todos os de quem assina o Clubinho.'],
        links: [collection('Abrir as missões', 'quests')],
      },
      {
        id: 'icones-origem', question: 'Como mudo os ícones que dizem de onde veio cada card?',
        steps: ['Na página Ícones de origem, mude o nome, o emoji ou envie uma imagem para cada origem.', 'Desligue as que não quiser mostrar, ou todas de uma vez.'],
        notes: ['As missões não têm ícone: elas pagam moedas, e o card aparece como pacotinho ou loja.', 'Só o dono do álbum vê os ícones. Um card antigo, sem registro, fica sem ícone.'],
        links: [collection('Abrir os ícones', 'card-origins')],
      },
      {
        id: 'raridades', question: 'Como mudo a raridade de um card, ou o nome e as cores de uma raridade?',
        steps: ['Para um card, abra-o na página Cards e escolha a Raridade. Para vários, selecione os cards e escolha “Mudar a raridade”.', 'Para mudar o nome, o selo, o ícone, as cores e as artes de uma raridade, abra FortCards > Raridades.'],
        notes: ['A escolha feita no card não é desfeita pela atualização do catálogo. “A do catálogo” volta à raridade do jogo.', 'As raridades são as do jogo: não dá para criar nem excluir. “Voltar ao original” desfaz as mudanças de uma delas.', 'Um asterisco na lista de cards marca a raridade escolhida no painel.'],
        links: [{ label: 'Abrir as raridades', route: '/fortcards/raridades' }, collection('Abrir os cards')],
      },
      {
        id: 'pacotinho', question: 'Como mudo a animação do pacotinho?',
        steps: ['Abra FortCards > Efeitos. Em “Abertura do pacotinho”, escolha o modelo do cupom e o da estrela.', 'Em “Tempo e movimento” e “Tamanho e posição”, ajuste a velocidade, o tamanho do pacotinho, a altura em que ele para, quando sai da tela e até onde os cards sobem.', 'Em “Quando vem mais de um card”, escolha como eles aparecem. Em “Pacotinho por quantidade de cards”, crie faixas (1 card, 2 a 3, o máximo) com o pacotinho e o texto de cada uma.', 'Toque em “Cupom” ou “Estrela” para ver a prévia e depois em Salvar.'],
        notes: ['Aparece só no site, ao usar um cupom ou uma estrela. A loja e a skin do Clube mostram o card direto.', 'A chave desliga para todos. Cada pessoa pode desligar só para si, em Configurações > Aparência no site.', '“Animação padrão” volta aos valores originais.'],
        links: [{ label: 'Abrir os efeitos', route: '/fortcards/efeitos' }],
      },
      {
        id: 'efeitos', question: 'Como mudo os efeitos de quando alguém ganha um card?',
        steps: ['Abra FortCards > Efeitos e escolha um efeito para ver a prévia e mudar desenhos, cores, duração, intensidade e suspense.', 'Em “Quando cada efeito toca”, escolha o efeito de cada raridade, das repetidas e da evolução.'],
        notes: ['Os efeitos aparecem só no site. No bot, a pessoa recebe a imagem do card e um aviso quando ele pode evoluir.', 'Os efeitos que vêm com o sistema não podem ser excluídos, só desligados ou editados.'],
        links: [{ label: 'Abrir os efeitos', route: '/fortcards/efeitos' }],
      },
      {
        id: 'avisar-jogadores', question: 'Como aviso os jogadores do FortCards?',
        steps: ['Abra FortCards > Notificações e escreva o título e a mensagem.', 'Escolha quem recebe (todos, Clubinho ou uma pessoa) e onde: no site, no bot ou nos dois.', 'Clique em “Enviar agora” ou preencha a data para agendar.'],
        notes: ['Troca aceita, bônus, missões novas e álbum novo já avisam sozinhos. Cada um pode ser desligado na mesma página, no site e no bot.', 'Os avisos de troca levam a imagem das skins e, quando a pessoa pode decidir, os botões de aceitar e recusar.', 'O bot só consegue escrever para quem já o abriu no privado. Quem bloqueou aparece como “sem entrega”.', 'Excluir tira o aviso do site, mas não apaga o que já chegou no Telegram.'],
        links: [{ label: 'Abrir as notificações', route: '/fortcards/notificacoes' }],
      },
      {
        id: 'limite-trocas', question: 'Como limito quantas trocas cada pessoa pode abrir?',
        steps: ['Abra a página Limites de trocas da Coleção de Cards.', 'Escolha quando o contador recomeça: todo dia, toda semana ou todo mês.', 'Preencha os números de quem não assina e de cada plano do Clubinho: um para as trocas com os cards definidos e outro para os pedidos em que a pessoa só diz o que quer.'],
        notes: ['Em branco é sem limite, e zero não deixa abrir. Enquanto nada for salvo, ninguém tem limite.', 'Os números de um plano só valem com o benefício “Mais trocas no FortCards” ligado nele.', 'Só conta para quem abre a troca. Recusada, cancelada ou vencida, ela devolve a vez.', 'O máximo de cards de cada lado é outro número: fica na página Ajustes, e vale no bot e no site.'],
        links: [collection('Abrir os limites', 'trade-limits')],
      },
      {
        id: 'opcoes-trocas', question: 'Como mudo o que aparece nas trocas do site?',
        steps: ['Abra a página Opções de trocas da Coleção de Cards.', 'Ligue ou desligue a quantidade de cards, os filtros, o “Só os que não tenho” e o aviso do único card.', 'Em Contraproposta, escolha se dá para pedir só os cards marcados para troca ou qualquer um de um álbum público.', 'Clique em “Salvar opções”.'],
        notes: ['As propostas que já estavam abertas não mudam.', 'De um álbum privado, só dá para pedir os cards marcados e, com a opção ligada, os da própria oferta.'],
        links: [collection('Abrir as opções', 'trade-options')],
      },
      {
        id: 'niveis-album', question: 'Como mudo os níveis do álbum?',
        steps: ['Abra a página Níveis do álbum da Coleção de Cards.', 'Mude os nomes e quantos cards diferentes cada nível pede, adicione ou exclua níveis.', 'Para ter níveis dentro do álbum, ligue “Níveis por temporada” e defina a porcentagem de cada um.', 'Se uma temporada precisa de outra regra, adicione-a em “Temporadas diferentes”: com níveis próprios ou sem nível.', 'Clique em “Salvar níveis”.'],
        notes: ['Os níveis por temporada começam desligados.', 'Ao salvar, todo mundo passa na hora para o nível que corresponde aos cards que já tem, para cima ou para baixo.', 'O nível de uma temporada pode descer quando mais cards dela são liberados, porque a conta é em porcentagem.'],
        links: [collection('Abrir os níveis', 'album-levels')],
      },
      {
        id: 'evolucao', question: 'Como funciona a evolução das skins?',
        steps: ['A pessoa junta cópias do mesmo card (4, no padrão) e evolui no site, em Evoluções, ou no bot, com /evoluir.', 'As cópias são gastas e o próximo estilo da skin é liberado. Para o seguinte, são necessárias cópias desse estilo.', 'Para mudar quantas cópias são necessárias ou desligar a evolução, abra a página Ajustes da Coleção de Cards.'],
        notes: ['Só evoluem as skins que têm estilos no catálogo do jogo. Os estilos evoluídos não podem ser trocados.', 'Com muitas skins liberadas, repetir a mesma quatro vezes é raro. Liberar menos skins de cada vez ou pedir menos cópias torna a evolução mais frequente.'],
        links: [collection('Abrir os ajustes', 'settings')],
      },
    ],
  },
  {
    title: 'Bots e comandos',
    questions: [
      {
        id: 'mudar-texto', question: 'Como mudo o texto, a imagem ou os botões de um comando?',
        steps: ['Abra o bot, entre em Recursos e escolha o comando.', 'Edite na aba Resposta e confira na prévia antes de salvar.'],
        notes: ['“Voltar ao texto padrão” desfaz a personalização.', 'Avisos de moderação e de erro ainda são escritos pelo bot e não podem ser editados.'],
      },
      {
        id: 'resposta-ao-comando', question: 'A quem o bot responde no grupo?',
        notes: [
          'A resposta sempre vem como resposta à mensagem do comando.',
          'As respostas rápidas (#palavra) e a chamada #adm usadas em resposta a alguém continuam respondendo à mensagem dessa pessoa, para mostrar de quem se trata.',
          'Quando dois bots do grupo têm o mesmo comando, só responde o que for chamado pelo nome, como /ajuda@FortMeBot.',
          'Cada comando tem a opção “Resposta efêmera”, em Recursos, na aba Geral do comando: ligada, só quem enviou vê a resposta no grupo. Os comandos com ela ligada têm a etiqueta Efêmera na lista.',
          'Já vêm ligados os comandos que só interessam a quem pediu, como saldo, coleção e ajuda. Vêm desligados as skins do dia, o /x1, os rankings, o /jardim, o /trocar, o /adm e os comandos criados no painel.',
          'Recusas e erros são sempre efêmeros. Os avisos ao grupo, como uma punição, são sempre públicos.',
          'Para isso o bot precisa ser administrador do grupo: é uma exigência do Telegram. Onde ele não é, a resposta sai para todos.',
        ],
      },
      {
        id: 'ajuda-do-bot', question: 'De onde vem a lista de comandos do /ajuda e do /help?',
        steps: ['Para um comando sair da lista, desligue-o em Recursos ou, só em um grupo, em Permissões.', 'Para mudar a explicação dele, edite a descrição do comando em Recursos.'],
        notes: ['A lista é montada na hora, separada por módulo: só mostra o que está ligado e o que a pessoa pode usar naquele grupo.', 'No FortCards, o /ajuda abre o tutorial, e “Ver só os comandos” (ou /ajuda comandos) mostra a lista.'],
      },
      {
        id: 'limitar-comando', question: 'Como limito um comando a certos grupos?',
        steps: ['Abra o bot, entre em Permissões e escolha o grupo.', 'Ligue ou desligue o módulo ou o comando e, se quiser, escreva o aviso do bloqueio.'],
        notes: ['Quem pode usar cada comando (todos ou só a equipe) fica em Recursos, na aba Permissões do comando.', 'Comandos que agem sobre outras pessoas ficam sempre restritos à equipe.'],
      },
      {
        id: 'so-no-privado', question: 'Como faço um comando funcionar só no privado?',
        steps: ['Em Recursos, abra o comando e, na aba Geral, ligue “Só no privado”.'],
        notes: ['Vem desligada em todos os comandos. Ligada, quem usa o comando no grupo recebe um botão que abre a conversa com o bot.',
          'O /atendimento e o /paguei funcionam nos grupos, mas o que a pessoa precisa escrever ou enviar continua no privado: o que se digita num grupo todos veem.'],
      },
      {
        id: 'copiar-bot', question: 'Como crio uma cópia de um bot?',
        steps: ['Crie o bot no @BotFather e copie o token.', 'No bot original, abra Configurações e clique em “Copiar bot”.', 'Na cópia, confira os canais de destino e clique em “Ativar bot”.'],
        notes: ['O token é conferido no Telegram e nunca é mostrado de novo.', 'Coleções e assinaturas são da comunidade: valem no original e na cópia.'],
      },
      {
        id: 'bloquear-grupo', question: 'Como tiro os bots de um grupo de spam e impeço que voltem?',
        steps: ['Em Grupos e canais, clique no ícone de bloqueio do grupo, ou abra o grupo e clique em “Bloquear”.', 'Escreva o motivo, se quiser, e confirme. Todos os bots saem na hora.'],
        notes: ['Se alguém adicionar um dos bots de novo, ele sai sozinho.', 'Para bloquear um grupo que não aparece na lista, use “Bloqueados” e informe o ID do Telegram.',
          'Bloqueou por engano? Em “Bloqueados”, clique em “Desbloquear” e adicione os bots de novo no Telegram.', 'Grupos oficiais e os que a equipe usa para logs e atendimento não podem ser bloqueados.'],
        links: [{ label: 'Abrir Grupos e canais', route: '/groups' }],
      },
      {
        id: 'bot-parado', question: 'O bot parou de responder. O que confiro?',
        steps: ['Em Configurações do bot, veja se o status é Online.', 'Em Permissões, veja se o comando está ligado naquele grupo.', 'Em Logs, veja se há erros recentes.'],
        notes: ['Em manutenção ou desligado, o bot responde com a mensagem escrita em Configurações do bot. Em manutenção, quem administra o bot continua usando.'],
      },
      {
        id: 'teste-de-log', question: 'O teste de log falhou. O que confiro?',
        steps: ['Leia o aviso: ele diz qual bot tentou enviar e o motivo da recusa.', 'Adicione esse bot ao grupo ou canal do destino. Em canais, ele precisa ser administrador.', 'Confira o ID do grupo e o do tópico em Configurações do bot.'],
        notes: ['Os erros de todos os bots e os avisos de deploy saem por um bot registrador, quando o servidor tem um. FortCards, FortMe e as lojas só publicam erros, então é o registrador que precisa estar no grupo de logs.', 'Um botão “Testar” apagado quer dizer que aquele assunto ainda não tem destino.'],
      },
      {
        id: 'topico-do-log', question: 'Como mando os logs para um tópico do grupo?',
        steps: ['Em Configurações do bot, abra os canais de destino e escolha o grupo.', 'Em “Tópico”, escolha um da lista, digite o número ou clique em “Criar tópico”.'],
        notes: ['O Telegram não informa os tópicos de um grupo: a lista tem os que algum bot já viu. Para um tópico antigo aparecer, mande uma mensagem nele.', 'Para criar, o bot precisa ser administrador com permissão de gerenciar tópicos.', 'Cada assunto pode ter o próprio destino. Sem ele, vale o “Padrão”.'],
      },
      {
        id: 'links-atendimento', question: 'Como revogo os links do grupo de atendimento?',
        steps: ['Em Atendimento, clique em “Revogar links do grupo”.'],
        notes: ['Os links já são revogados sozinhos quando a pessoa entra, quando outro link é criado para ela e quando o atendimento é encerrado.', 'O número no botão são os links que ainda valem. Dos atendimentos antigos, só o último link de cada um é conhecido.', 'Links criados à mão no Telegram, ou por outro bot, não entram na conta.'],
        links: [{ label: 'Abrir Atendimento', route: '/support' }],
      },
    ],
  },
  {
    title: 'Equipe e acessos',
    questions: [
      {
        id: 'dar-acesso', question: 'Como libero o painel para alguém da equipe?',
        steps: ['Em Membros, abra a pessoa e mude o papel dela para administrador.', 'Na mesma página, em “Acesso ao painel”, marque as telas e os bots e clique em “Salvar acesso”.'],
        notes: ['O papel sozinho não libera nenhuma tela.', 'SuperAdmins veem tudo e não precisam de marcação.'],
        links: [{ label: 'Abrir Membros', route: '/members' }],
      },
      {
        id: 'so-superadmin', question: 'O que só um SuperAdmin pode fazer?',
        notes: ['Trocar os logos, copiar e ativar bots, promover outro SuperAdmin, banir direto pelo Telegram e ver esta página.', 'SuperAdmins têm os benefícios do Clubinho sem assinar, exceto participar dos sorteios exclusivos.'],
      },
      {
        id: 'admin-do-bot', question: 'Como deixo alguém comandar um bot no Telegram sem dar acesso ao painel?',
        steps: ['Abra o bot, entre em Configurações e vá até “Quem administra pelo Telegram”.', 'Escolha a pessoa, o papel e se vale em todos os grupos ou em um só.'],
      },
    ],
  },
  {
    title: 'Clubinho',
    questions: [
      {
        id: 'registrar-pagamento', question: 'Como registro um pagamento feito por fora?',
        steps: ['Em Clubinho > Assinantes, clique em “Registrar pagamento”.', 'Escolha a pessoa, o plano, os meses e o valor.'],
        links: [{ label: 'Abrir o Clubinho', route: '/vip' }],
      },
      {
        id: 'chances-sorteio', question: 'Como escolho as chances de um sorteio?',
        steps: ['Em Clubinho > Sorteios, crie ou edite um sorteio aberto e escolha o modo em “Chances deste sorteio”.', 'Ajuste os números e clique em “Ver a chance de cada pessoa” para conferir antes de salvar.', 'O padrão dos sorteios novos fica na aba Chances.'],
        notes: ['Equilibrado: a chance cresce a cada participação sem ganhar, quem está chegando tem um bônus e quem ganhou há pouco descansa.', 'Rodízio: ganha primeiro quem ganhou menos vezes no período. 100% aleatório: todos têm a mesma chance.', 'Contam os sorteios do mesmo grupo e, nos do Clubinho, todos os do Clubinho. “Conta para as próximas chances” desligado deixa um sorteio de fora dessa conta.', '“Só para assinantes” vem ligado num sorteio novo e pode ser mudado a qualquer momento enquanto ele está aberto. Com ele, quem está sem a assinatura ativa na hora de sortear não concorre.', 'As chances e os números só aparecem aqui. No bot, a pessoa vê entre quantos participantes ela está.'],
        links: [{ label: 'Abrir as chances', route: '/vip/sorteios', query: { aba: 'chances' } }],
      },
      {
        id: 'entrada-grupo-clubinho', question: 'Por que o bot retirou alguém do grupo do Clubinho?',
        notes: ['Só fica no grupo exclusivo quem está com a assinatura ativa. O bot confere cada entrada, retira sem banir e avisa a pessoa no privado, com o botão para assinar.', 'Sem assinar, só os SuperAdmins podem ficar. Ter um papel nos bots ou ser administrador do grupo não basta. Um assinante punido também fica.', 'O Telegram não deixa o bot retirar um administrador do grupo: nesse caso o log pede que a equipe faça isso à mão.', 'As retiradas aparecem no log de assinaturas. Quem já estava no grupo antes dessa regra não é conferido.', 'O bot do sorteio ou o moderador precisa ser administrador do grupo com permissão para banir.'],
        links: [{ label: 'Abrir os assinantes', route: '/vip' }],
      },
      {
        id: 'regulamento', question: 'Como mudo o regulamento?',
        steps: ['Em Clubinho > Sorteios, abra a aba Regulamento.', 'Escreva o texto, confira a prévia, diga o que mudou e clique em “Publicar”.'],
        notes: ['O /regulamento responde com o texto novo na hora.', 'Toda versão fica no histórico, com data e autor. Para voltar a uma, abra-a, clique em “Usar este texto” e publique.', 'Os planos, a chave Pix e as porcentagens entram por variáveis e acompanham o painel.'],
        links: [{ label: 'Abrir o regulamento', route: '/vip/sorteios', query: { aba: 'regulamento' } }],
      },
      {
        id: 'desfazer-banimento', question: 'Bani alguém por engano. Como desfaço?',
        steps: ['Em Membros, abra a pessoa e clique em “Desfazer banimento”.', 'Ou, no Telegram, use o botão “Desbanir” do log ou /unban com o ID da pessoa, que pode ser colado do log como #BR1234.'],
        notes: ['Pelo painel, a pessoa é liberada em todos os grupos, incluindo o do Clubinho.', 'Ela é avisada no privado. Quem assina recupera os benefícios e recebe o convite do grupo do Clubinho.', 'Se o banimento foi feito à mão no Telegram, ele não aparece no painel: use “Liberar em todos os grupos”, embaixo das punições.', 'O Telegram não devolve a pessoa ao grupo sozinho: ela precisa entrar de novo.'],
        links: [{ label: 'Abrir Membros', route: '/members' }],
      },
      {
        id: 'upgrade', question: 'Como alguém troca para um plano mais caro no meio da assinatura?',
        steps: ['A pessoa vê os valores em /upgrade no bot ou na página do Clubinho do site e paga só a diferença.', 'Ela escolhe o plano e por quantos dos meses já pagos, confirma o valor e recebe a chave Pix.', 'Quando o Pix é reconhecido, o plano muda sozinho.', 'Se pagou por fora, use “Registrar pagamento”, ligue “É um upgrade” e diga os meses.'],
        notes: ['O valor do pedido fica garantido por 3 dias.', 'O vencimento não muda. Se o upgrade for só de parte dos meses, a pessoa volta sozinha ao plano de antes no resto.', 'No primeiro Pix de cada conta, a pessoa informa no bot ou no site o ID da transação do comprovante. Um valor diferente do pedido espera a escolha dela.', 'O valor dos upgrades fica inteiro com a comunidade na Caixa.'],
        links: [{ label: 'Abrir os assinantes', route: '/vip' }],
      },
      {
        id: 'clubinho-nos-sites', question: 'Como mostro ou escondo a página do Clubinho nos sites?',
        steps: ['Abra Clubinho > Página nos sites e ligue o FortCards, o Elementário ou os dois.', 'Escreva o texto de abertura, se quiser, e salve.'],
        notes: ['Ela nasce desligada. O conteúdo é o mesmo nos dois; os planos vêm de Planos e a chave PIX, de Caixa.'],
        links: [{ label: 'Abrir a página', route: '/vip/site' }],
      },
      {
        id: 'central-planos', question: 'Onde mudo tudo o que cada plano oferece?',
        steps: ['Abra Clubinho > Planos. As abas juntam planos e preços, benefícios, cards por pacotinho, limites de trocas, skins do Clube e álbuns.'],
        notes: ['As mesmas opções continuam nas páginas do FortCards: mudar em um lugar muda no outro.', 'Quem tem a permissão dos planos muda tudo por aqui, mesmo sem a do FortCards.'],
        links: [{ label: 'Abrir os planos', route: '/vip/planos' }],
      },
      {
        id: 'imagem-do-plano', question: 'Como coloco uma imagem ou um ícone do plano no perfil das pessoas?',
        steps: ['Em Clubinho > Planos, edite o plano.', 'Em “No perfil de quem assina, nos sites”, envie uma imagem ou escreva um emoji, e salve.'],
        notes: ['Aparece no perfil do FortCards e do Elementário e na lista de planos.', 'Sem imagem e sem emoji, nada é mostrado. Quem não tem uma assinatura vigente, ou está sem o benefício “Selo do plano no perfil dos sites”, também não mostra.'],
        links: [{ label: 'Abrir os planos', route: '/vip/planos' }],
      },
      {
        id: 'beneficios', question: 'Como mudo os benefícios de um plano ou de uma pessoa?',
        steps: ['Os do plano ficam em Clubinho > Planos, na aba Benefícios.', 'Os de uma pessoa ficam em “Gerenciar”, na linha dela: dá para retirar um benefício sem cancelar a assinatura.'],
        notes: ['Quem está banido ou silenciado fica sem os benefícios enquanto a punição durar. Eles voltam sozinhos.', 'A quantidade de divulgações é a cada tantos dias do plano, contados da assinatura, e não por mês do calendário. O bot mostra à pessoa quando renova.'],
        links: [{ label: 'Abrir os benefícios', route: '/vip/planos', query: { aba: 'beneficios' } }],
      },
      {
        id: 'nomes-dos-beneficios', question: 'Como mudo o nome dos benefícios que as pessoas leem?',
        steps: ['Abra Clubinho > Planos, na aba Benefícios.', 'Mude o texto ou o emoji ao lado do benefício e clique em Salvar.'],
        notes: ['Vale na hora nos dois sites, no /plano, no /pix e na confirmação da assinatura, para todos os planos.', 'Nas frases com número, mantenha {{quantidade}}: é onde entra a quantidade do plano.', 'Para voltar ao original, apague o texto e salve.'],
        links: [{ label: 'Abrir os nomes', route: '/vip/planos', query: { aba: 'beneficios' } }],
      },
      {
        id: 'tag-vencida', question: 'A tag do Clubinho continua em quem já não assina. O que faço?',
        notes: ['Ela sai na rotina diária, junto com o cargo e o acesso ao grupo exclusivo.', 'Se o Telegram recusar, o log de assinaturas mostra “Tag não retirada”, e o bot tenta de novo todo dia. Confira se o moderador do grupo é administrador com permissão para editar tags de membros.', 'Só sai a tag dada pelo Clubinho. A que a própria pessoa escolheu fica.'],
      },
    ],
  },
  {
    title: 'Streamers e Twitch',
    questions: [
      {
        id: 'cards-na-live', question: 'Como deixo um assinante dar pacotinhos na live dele?',
        steps: ['Em Streamers > Twitch, ligue “Pacotinhos por Pontos do Canal” e defina o mínimo de pontos do cupom e da estrela.', 'Em Clubinho > Planos, edite o plano, ligue o benefício “Pacotinhos para dar na live da Twitch” e diga quantos pacotinhos de cupom e de estrela ele dá por ciclo.', 'O assinante entra no FortCards, abre Conta > Streamer, conecta o canal, liga os resgates que quiser e escolhe o preço, quantos pacotinhos dar por live e quantos cada pessoa resgata.'],
        notes: ['Cada resgate gasta um pacotinho da cota, e os cards que saem dele seguem o plano de quem resgata, na página Cards por pacotinho.', 'A cota é do streamer e volta inteira a cada ciclo do plano, sem acumular. Quando acaba, o resgate fica pausado no canal.', 'De início, os resgates só valem com a live no ar. O streamer pode mudar isso na página dele.', 'Só canais Afiliados ou Parceiros têm Pontos do Canal.', 'O espectador não precisa assinar nada, só ligar a Twitch à conta do site. Sem isso, os pontos dele voltam.', 'As chances são as mesmas dos pacotinhos, da página Chances.'],
        links: [{ label: 'Abrir a Twitch', route: '/streamers/twitch' }, { label: 'Abrir os planos', route: '/vip/planos' }],
      },
      {
        id: 'resgate-recusado', question: 'Alguém gastou os pontos na live e não recebeu o card. O que aconteceu?',
        steps: ['Abra Streamers > Twitch, na aba Resgates, e busque pelo nome do espectador ou do canal.', 'A linha mostra o motivo e se os pontos já voltaram.'],
        notes: ['“Os pontos podem não ter voltado” aparece quando a Twitch não aceitou a devolução por 3 dias, quase sempre porque o canal foi desconectado. Nesse caso, só o streamer resolve, pela fila de resgates da Twitch.'],
        links: [{ label: 'Abrir os resgates', route: '/streamers/twitch', query: { aba: 'redemptions' } }],
      },
    ],
  },
  {
    title: 'Elementário e apoiadores',
    questions: [
      {
        id: 'codigos-apoiador', question: 'Onde escolho quais códigos de apoiador aparecem?',
        steps: ['Abra Códigos de apoiador.', 'Em “Onde aparecem”, escolha para cada lugar: todos, um fixo, um aleatório ou um grupo.', 'Em “Mensagens dos bots”, ligue o código em cada bot, escreva a mensagem dele e marque os comandos em que ela entra.'],
        notes: ['A lista de membros do Clubinho na página Apoiadores é montada sozinha, pelas assinaturas ativas.'],
        links: [{ label: 'Abrir os códigos', route: '/apoiadores' }],
      },
      {
        id: 'combos-no-site', question: 'Por que um combo sumiu do site?',
        notes: ['O site mostra só os combos publicados cujo autor tem agora o benefício “Publicar combos no Elementário”. Quando a assinatura vence, o combo sai; quando ela volta, ele reaparece.', 'Um combo também pode ter sido ocultado pela equipe, na aba de combos do Elementário.'],
        links: [{ label: 'Abrir o Elementário', route: '/elementario' }],
      },
      {
        id: 'pontos-ajuda', question: 'Quando uma ajuda dá pontos no ranking do Elementário?',
        notes: ['Só quando o elemental é novo para quem agradece, e uma vez por elemental em cada temporada para o mesmo par de pessoas.', 'Agradecer de novo continua no histórico, sem pontos. As ajudas de antes desta regra mantêm os seus.', 'As coleções são marcadas por cada pessoa: o ranking mostra o que foi declarado, e não uma prova.'],
      },
      {
        id: 'excluir-conta', question: 'O que some quando alguém exclui a conta no Elementário?',
        notes: [
          'Quem também joga o FortCards escolhe: só os dados do Elementário, que mantém o perfil e os cards, ou a conta inteira.',
          'A conta inteira apaga também o perfil, que é o mesmo nos dois sites, e a ligação com o Google. Para quem só entra pelo Google, o FortCards vai junto.',
          'O cadastro do Telegram continua, porque os bots, a moderação e as assinaturas dependem dele.',
        ],
      },
      {
        id: 'ativar-elementais', question: 'Como ativo ou guardo vários elementais de uma vez?',
        steps: ['No Elementário, escolha as temporadas e depois os elementais.', 'Aplique agora ou programe para uma data.'],
        links: [{ label: 'Abrir o Elementário', route: '/elementario' }],
      },
      {
        id: 'skin-nova', question: 'Uma skin nova do jogo ainda não apareceu. O que faço?',
        steps: ['O catálogo se atualiza sozinho todo dia, pouco depois das 21h (Brasília).', 'Para não esperar, use “Sincronizar agora” na Base de conhecimento.', 'No FortCards, use “Trazer skins novas” na página Cards.'],
        links: [{ label: 'Abrir a Base de conhecimento', route: '/ferramentas/base-de-conhecimento' }],
      },
    ],
  },
  {
    title: 'Jogos',
    questions: [
      {
        id: 'abrir-jogo', question: 'Como abro o jogo para todo mundo?',
        steps: ['Abra Jogos > Visão geral e experimente o jogo no quadro ao lado.', 'Confira “Central de pontos”, “Loja” e “Prêmios na pista”, que dão moedas do FortCards.', 'Ligue “Jogo aberto para todos” e salve.'],
        notes: ['Fechado, só os administradores jogam, no Telegram e no site, e veem o jogo no /games.', 'Quem não entrou na conta pode treinar, sem ganhar pontos.', '“Mostrar no site” desligado tira o jogo do Elementário e o deixa só no Telegram.'],
        links: [{ label: 'Abrir a Visão geral', route: '/jogos/infinito/visao-geral' }],
      },
      {
        id: 'modo-facil', question: 'Como deixo o jogo mais fácil para uma criança?',
        steps: ['Abra Jogos > Modo fácil e escreva o ID do Telegram ou o @usuário da pessoa. Dá para pôr várias.', 'Experimente a corrida no quadro ao lado e ajuste a velocidade, os buracos e os obstáculos.', 'Salve. Vale na próxima corrida dela.'],
        notes: ['Recompensas e rankings nascem desligados: a corrida é só por diversão, e o jogo diz isso à pessoa.', 'Quem só entra pelo Google pode ser posto pelo botão em Partidas e replays, depois de jogar uma vez.'],
        links: [{ label: 'Abrir o Modo fácil', route: '/jogos/infinito/facil' }],
      },
      {
        id: 'jogo-no-telegram', question: 'Como coloco o jogo dentro do Telegram?',
        steps: ['No BotFather, envie /newgame, escolha o bot e mande título, descrição e a capa de 640 × 360.', 'Escolha um nome curto e escreva o mesmo nome em Jogos > Telegram.', 'Ainda no BotFather, envie /setinline para o botão “Desafiar amigos” funcionar.', 'Salve e envie /games no grupo.'],
        notes: ['Cada grupo tem o próprio ranking, da semana e de sempre, que começa quando alguém joga pela mensagem enviada nele. O ranking global junta todo mundo.', 'O placar só vai para o grupo depois da conferência. Se você recusar uma partida já aprovada, o placar dela sai.', 'O “Fulano marcou X” é uma mensagem do próprio Telegram: sai quando a pessoa passa do recorde dela naquele grupo.', 'Quem saiu dos rankings no Elementário joga e ganha pontos, mas não aparece no grupo. Dentro do jogo há um botão para aparecer só nos jogos.'],
        links: [{ label: 'Abrir Telegram', route: '/jogos/infinito/telegram' }],
      },
      {
        id: 'personagens-do-jogo', question: 'Como faço um personagem ser desbloqueado com pontos?',
        steps: ['Abra Jogos > Personagens.', 'Escolha “Ao juntar pontos” ou “Comprado com pontos” e diga quantos.', 'Salve.'],
        notes: ['Pelo menos um personagem precisa ficar grátis.', 'Os personagens só mudam a aparência: nenhum dá vantagem na corrida.', 'Quem comprou ou já usou um personagem, uma música ou um paraquedas continua com ele quando você o desliga.', 'As setas mudam a ordem na tela do jogo, e a animação é a que aparece nos menus.'],
        links: [{ label: 'Abrir os Personagens', route: '/jogos/infinito/personagens' }],
      },
      {
        id: 'segredo-do-jogo', question: 'Como funciona o personagem secreto do jogo?',
        steps: ['Em Jogos > Personagens, um personagem pode ficar como “Segredo da corrida”. Escreva nele a dica que aparece no jogo.', 'Em Jogos > Corrida e fases, no Segredo, ajuste o caminho até ele. “Experimentar a subida” começa direto nela.', 'Salve.'],
        notes: ['A pessoa pula e desliza no ar ao atravessar três portais seguidos. A tela clareia, e ela sobe: segurar vai para a direita, e soltar, para a esquerda.', 'Quem encosta no que cai é eliminado e fica com o placar que já tinha. Quem chega ao alto volta para a corrida, e o personagem é dela quando a corrida for aprovada.', 'Quem já tem pode subir de novo, mas no alto uma chuva de bolas elimina.', 'Recusar a corrida que deu o personagem tira ele da pessoa.', 'Os nomes e as frases ficam em Textos e guia, no grupo Segredo. A missão “Descobrir o segredo do jogo” fica nas missões do FortCards.'],
        links: [{ label: 'Abrir os Personagens', route: '/jogos/infinito/personagens' }, { label: 'Abrir a Corrida', route: '/jogos/infinito/corrida' }],
      },
      {
        id: 'personagem-novo', question: 'Como adiciono um personagem ou uma música?',
        steps: ['Em Jogos > Personagens, escreva o nome em “Personagem novo” e adicione.', 'Envie a folha de 1200 × 750 px, com 6 colunas e 3 linhas: corrida, pulo e queda.', 'Escolha como conseguir, a animação e o lugar na ordem, e salve.', 'Para uma música, faça o mesmo em Jogos > Músicas, com um arquivo de 1 a 3 minutos.'],
        notes: ['Cada quadro tem 200 × 250 px, virado para a direita, com os pés a 4 px da borda de baixo. Uma folha em outra proporção é remontada sozinha ao enviar; “Ajustar a folha” faz o mesmo com uma antiga.', 'A folha de movimentos extras é opcional: sem ela, o jogo faz os movimentos com a corrida e o pulo.', 'Use só músicas que a comunidade pode publicar.', 'Excluir tira o item também de quem comprou. Para só esconder, desligue.'],
        links: [{ label: 'Abrir os Personagens', route: '/jogos/infinito/personagens' }, { label: 'Abrir as Músicas', route: '/jogos/infinito/musicas' }],
      },
      {
        id: 'cenarios-do-jogo', question: 'Como troco o fundo e as peças de um cenário do jogo?',
        steps: ['Abra Jogos > Cenários e escolha o cenário.', 'Em “Fundo em camadas”, envie as imagens da mais longe para a mais perto e ajuste a velocidade de cada uma na prévia.', 'Em “Peças da pista”, escolha entre “Fixa” e “Animada” e envie a imagem ou a tira com os quadros lado a lado.', 'Salve.'],
        notes: ['O fundo pede imagens contínuas (“seamless” ou “tileable”, nos pedidos para uma IA): as laterais se encaixam, porque elas se repetem. Quando não encaixam, o painel avisa e oferece juntar com o espelho.', 'Uma tira em outra proporção, com sobras em volta, é ajustada ao enviar. O fundo precisa ser transparente, e a quantidade de quadros, certa.', 'O tamanho muda só o desenho, e não a área que machuca.', 'Sem nenhuma camada, o jogo desenha o fundo dele.'],
        links: [{ label: 'Abrir os Cenários', route: '/jogos/infinito/cenarios' }],
      },
      {
        id: 'paraquedas-do-jogo', question: 'Como adiciono paraquedas ao jogo?',
        steps: ['Abra Jogos > Paraquedas.', 'Busque pelo nome um do Fortnite e clique nele, ou dê um nome e envie a sua imagem.', 'Escolha se é grátis, liberado ao juntar pontos ou comprado, e salve.'],
        notes: ['Cada pessoa escolhe o dela no menu do jogo, e o original é sempre grátis.', 'Muda só a chegada, durante a contagem do começo. “Chegada de paraquedas” desliga a animação.', 'Excluir tira o paraquedas também de quem comprou, sem devolver os pontos. Para só esconder, desligue.'],
        links: [{ label: 'Abrir os Paraquedas', route: '/jogos/infinito/paraquedas' }],
      },
      {
        id: 'dificuldade-do-jogo', question: 'O jogo está fácil ou difícil demais. O que mudo?',
        steps: ['Abra Jogos > Corrida e fases.', '“Quanto a pista aperta” muda os buracos, os obstáculos e os trechos difíceis de uma fase para a outra.', '“Velocidade a mais por fase” continua acelerando depois da velocidade máxima.', 'Experimente no quadro ao lado antes de salvar.'],
        notes: ['Em “Obstáculos” ficam o tamanho deles e a altura do que vem de cima; em “Deslize”, a duração, a espera e quantas barras aparecem.', 'Cada fase troca o cenário, os perigos e a mecânica. Para os portais aparecerem mais vezes, diminua “Tamanho da fase”.', '“Voltar tudo ao original” desfaz só os números desta página.'],
        links: [{ label: 'Abrir Corrida e fases', route: '/jogos/infinito/corrida' }],
      },
      {
        id: 'tontura-no-jogo', question: 'Tem gente ficando tonta com o jogo. O que mudo?',
        steps: ['Abra Jogos > Efeitos e diminua “Movimento do fundo e da câmera” e “Tremor da tela”.', 'Em Jogos > Cenários, deixe o “Balanço” das camadas em zero, “Acompanha a subida” baixo e a camada da frente mais devagar.', 'Confira na prévia e salve.'],
        notes: ['Cada pessoa também pode ligar “Menos movimento” nos Ajustes do jogo, no menu ou na pausa. Vale só no aparelho dela.'],
        links: [{ label: 'Abrir os Efeitos', route: '/jogos/infinito/efeitos' }, { label: 'Abrir os Cenários', route: '/jogos/infinito/cenarios' }],
      },
      {
        id: 'proporcoes-do-jogo', question: 'Como mudo o tamanho dos botões, do rodapé e das peças do jogo?',
        steps: ['Abra Jogos > Proporções.', 'Escolha o que ver ao lado: o menu, a corrida, a tela da derrota ou a subida do segredo, no celular ou no computador.', 'Arraste os controles: a prévia muda na hora.', 'Salve quando gostar.'],
        notes: ['Cada grupo tem um botão que volta ao original.', 'O tamanho do personagem fica em Corrida e fases, porque muda também o que ele alcança e onde se machuca.', 'Nos Ajustes do jogo, cada pessoa ainda muda os botões da corrida, ou joga sem eles, as teclas no computador, o som e as cores para ela.'],
        links: [{ label: 'Abrir as Proporções', route: '/jogos/infinito/proporcoes' }, { label: 'Abrir Corrida e fases', route: '/jogos/infinito/corrida' }],
      },
      {
        id: 'atualizar-jogo', question: 'Mudei o jogo e tem gente vendo a versão antiga. O que faço?',
        steps: ['Espere um minuto: o jogo aberto busca sozinho o que você salvou, entre uma corrida e outra.', 'Se continuar antigo, abra Jogos > Visão geral e clique em “Forçar atualização”.'],
        notes: ['O jogo recarrega no menu ou depois que a pessoa perde, nunca no meio de uma corrida.', 'Salvar não precisa do botão. Ele serve para depois de publicar uma versão do site.'],
        links: [{ label: 'Abrir a Visão geral', route: '/jogos/infinito/visao-geral' }],
      },
      {
        id: 'placar-do-jogo', question: 'O que faz alguém subir no ranking do jogo?',
        steps: ['O placar soma três partes: a distância, o que a pessoa coleta e o estilo, que é passar raspando nos obstáculos.', 'Quem pega coisas em seguida multiplica o que coleta, até o teto que você escolher.', 'Para mudar o peso de cada parte, abra Jogos > Central de pontos.'],
        notes: ['O ranking mostra também os metros, as moedas e os elementais de cada corrida.', 'Um placar maior rende mais pontos por corrida. O máximo por corrida e por dia, na Central de pontos, continua valendo.'],
        links: [{ label: 'Abrir a Central de pontos', route: '/jogos/infinito/pontos' }],
      },
      {
        id: 'palavra-e-invasao', question: 'O que acontece ao completar FORTCARDS na corrida?',
        steps: ['As letras aparecem na pista, uma de cada vez e na ordem. A que passou volta mais à frente.', 'Com a palavra completa, a pessoa voa num card por alguns segundos, subindo e descendo com o toque, e um clarão troca a pista: ela invade a corrida de outro jogador.', 'O infinito se abre em cima do rival, os dois correm devagar numa plataforma segura e, depois do 3, 2, 1, seguem com a mesma velocidade.', 'Os itens de velocidade fazem um passar o outro. Vence quem continuar de pé, e completar a palavra de novo leva a outra corrida.'],
        notes: ['O rival é a gravação de uma corrida de verdade, de uma pessoa do mesmo grupo quando houver. Ele não é atrapalhado nem perde nada: só vê no menu que foi invadido.', 'Enquanto há poucas gravações, aparecem também corridas de treino, com o nome “Treino”.', 'Quem cai à frente de onde estava ganha uma parte do caminho pulado, com limite por invasão e por corrida. Esses metros não contam como corridos.', 'Quem saiu dos rankings nunca aparece como rival.', 'A cada palavra as letras ficam mais longe umas das outras.', 'Tudo se ajusta em Corrida e fases: a palavra, a invasão, os bônus, a contagem e os itens. Zero em “Tempo do rival na pista” desliga a invasão, e zero em “Distância entre as letras” desliga tudo.'],
        links: [{ label: 'Abrir Corrida e fases', route: '/jogos/infinito/corrida' }],
      },
      {
        id: 'premios-do-jogo', question: 'Como controlo os cupons, as estrelas e os cards achados na pista?',
        steps: ['Abra Jogos > Prêmios na pista.', 'Diga a chance em cada fase, a quantidade e o máximo por dia de cada um.', 'Salve. Vale nas próximas partidas.'],
        notes: ['Aparece no máximo um de cada por corrida, a partir da segunda fase.', 'O prêmio só é entregue quando a partida é aprovada.', 'Os nomes vêm da página Moedas da Coleção de Cards.'],
        links: [{ label: 'Abrir Prêmios na pista', route: '/jogos/infinito/premios' }],
      },
      {
        id: 'apoiadores-no-jogo', question: 'Como mostro os códigos de apoiador dentro do jogo?',
        steps: ['Em Códigos de apoiador, no quadro “Jogos”, escolha todos ou só alguns.', 'Abra Jogos > Apoiadores e ligue o rodapé dos menus, a tela de apoiadores ou os dois.', 'No rodapé, escolha entre trocar o código a cada tantos minutos ou deixar um fixo.', 'Em cada código, escolha o personagem, a animação e a fala do balão, e salve.'],
        notes: ['Só aparecem os códigos ativos e liberados para os jogos.', 'A fala em branco usa a padrão, que fica em Jogos > Textos e guia.'],
        links: [{ label: 'Abrir os Apoiadores do jogo', route: '/jogos/infinito/apoiadores' }, { label: 'Abrir os Códigos de apoiador', route: '/apoiadores' }],
      },
      {
        id: 'missoes-do-jogo', question: 'Como crio uma missão do FortCards para o jogo?',
        steps: ['Na página Missões da Coleção de Cards, crie uma missão e abra o assunto “Jogos”.', 'Escolha o que contar: corridas, placar, metros, fase, elementais, prêmios e outros.', 'Diga a quantidade e a recompensa, e salve ativa.'],
        notes: ['Só valem corridas de 100 metros ou mais, feitas com a conta e aprovadas na conferência.', 'Já existem cinco exemplos, desligados.'],
        links: [collection('Abrir as missões', 'quests')],
      },
      {
        id: 'partida-suspeita', question: 'O que faço com uma partida suspeita?',
        steps: ['Abra Jogos > Partidas e replays.', 'Leia o motivo e clique em “Assistir” para assistir ao que a pessoa fez.', 'Aprove, recuse ou bloqueie a pessoa nos jogos.'],
        notes: ['O placar do navegador nunca é usado: a partida é refeita com os toques e só vale o resultado dela.', 'Vermelho é prova e já chega recusado. Amarelo é suspeita: os pontos esperam você.', 'Um robô que imita bem uma pessoa pode passar. Por isso existem o máximo de pontos por dia e as trocas por dia.', 'Os toques ficam 30 dias. Depois disso, a partida não pode mais ser vista.'],
        links: [{ label: 'Abrir as partidas', route: '/jogos/infinito/partidas' }],
      },
      {
        id: 'placar-do-grupo', question: 'Como vejo, zero ou restauro o placar do jogo?',
        steps: ['Abra Jogos > Placares e escolha o site ou um grupo.', 'Troque entre geral e esta semana, e clique em “Assistir” para ver a melhor partida da pessoa.', 'Para recomeçar, clique em “Zerar placar” e confirme.', 'Para ver ou trazer de volta um placar zerado, abra “Histórico” e use “Ver placar” ou “Restaurar”.', 'Para zerar sozinho, use “Reinício automático”: o do alto da lista vale para o site e todos os grupos, e cada um pode ter o próprio.', 'Para recomeçar o jogo inteiro, use “Começar nova temporada”.'],
        notes: ['Zerar um placar tira as partidas dele também dos recordes e de “Todos os grupos”. Prêmios entregues, compras, missões, personagens e pontos da loja ficam.', 'A nova temporada zera o site, todos os grupos e os recordes e, se você quiser, os pontos ainda não gastos. Dá para desfazer por 30 dias.', 'No placar do site só contam as partidas do site. No de um grupo, só as abertas nele e, com “Só celular” na página Telegram, só as jogadas no celular.', 'O placar zerado fica 30 dias no histórico. Restaurado, ele conta junto com o atual, e cada pessoa fica com a melhor partida.', 'Ao restaurar, só ligue “Atualizar já o placar do Telegram” se não houver problema em o grupo receber um aviso por pessoa.', 'O reinício automático usa o horário de Brasília e vale a partir do próximo horário depois de salvar.', 'Quem escolheu não aparecer vem sem posição: só a equipe vê.', 'Dois bots no mesmo grupo têm um placar cada.'],
        links: [{ label: 'Abrir os placares', route: '/jogos/infinito/placares' }, { label: 'Abrir as partidas', route: '/jogos/infinito/partidas' }],
      },
      {
        id: 'computador-no-ranking', question: 'Quem joga no computador compete com quem joga no celular?',
        steps: ['Abra Jogos > Telegram.', 'Em “Quem entra nos rankings dos grupos”, escolha “Só celular” ou “Celular e computador”.', 'Salve. Vale para as corridas que terminarem depois.'],
        notes: ['Com “Só celular”, quem abre o Telegram do computador continua jogando, ganhando pontos e cumprindo missões, mas não aparece no ranking do grupo.', 'O site tem o ranking dele, com todos, e mostra o aparelho de cada um.', 'Ligar um teclado ou um mouse no celular conta como computador.', 'Em Partidas, os dois ícones dizem onde a corrida foi jogada. Nas antigas, o aparelho não foi registrado.', 'Alguém muito determinado pode fingir ser um celular: isto separa os rankings, e não serve de prova.'],
        links: [{ label: 'Abrir Telegram', route: '/jogos/infinito/telegram' }, { label: 'Abrir as partidas', route: '/jogos/infinito/partidas' }],
      },
      {
        id: 'perto-do-segredo', question: 'Como sei quem chegou perto do personagem secreto?',
        steps: ['Abra Jogos > Segredo.', 'Veja quantas pessoas passaram por cada etapa, quem chegou mais perto e o histórico de tentativas.', 'Clique em “Assistir” para ver a corrida.'],
        notes: ['Quantos portais seguidos são necessários, a altura da subida e a dificuldade ficam em Corrida e fases, no grupo Segredo.', 'Quem já tem o personagem não conta.', 'Das corridas feitas antes desta página, só entram as que ainda têm replay.'],
        links: [{ label: 'Abrir o segredo', route: '/jogos/infinito/segredo' }, { label: 'Abrir Corrida e fases', route: '/jogos/infinito/corrida' }],
      },
      {
        id: 'placar-alto', question: 'O placar do jogo está alto demais. O que eu mudo?',
        steps: ['Abra Jogos > Central de pontos e veja a coluna “No máximo”: é quanto cada coisa vale com os multiplicadores.', 'Diminua primeiro o “Teto do multiplicador” e depois os valores.', 'Clique em “Testar com corridas reais” para ver como ficariam as últimas corridas.', 'Salve.'],
        notes: ['O placar de cada letra é multiplicado pela sequência e pelos elementais. O de completar a palavra não é.', 'Ultrapassar, vencer e cair à frente de um rival têm o próprio placar, que nada multiplica.', 'A mudança vale para as próximas corridas. Os recordes antigos ficam: para todos começarem iguais, comece uma nova temporada em Placares.'],
        links: [{ label: 'Abrir a Central de pontos', route: '/jogos/infinito/pontos' }, { label: 'Abrir os placares', route: '/jogos/infinito/placares' }],
      },
      {
        id: 'imagens-do-jogo', question: 'Como troco as imagens e os sons do jogo?',
        steps: ['Abra Jogos > Imagens e sons.', 'Escolha o grupo, envie o arquivo na medida indicada e salve.', 'Para mudar só o tamanho de uma imagem, ou o volume de um som, mova o ajuste embaixo dela.', 'Se enviou PNG, clique em “Compactar imagens” antes de salvar: o jogo abre mais rápido no celular.'],
        notes: ['Remover volta ao original.', 'O tamanho não muda a dificuldade. Botões, molduras e fundos não têm esse ajuste, porque acompanham o que está dentro deles.', 'Em “Telas” ficam o logotipo e os fundos do menu, da loja, dos elementais e do ranking. Sem arquivo, o jogo desenha o fundo.', 'Personagens e elementais são folhas com vários quadros: a quantidade e a ordem deles precisam continuar iguais.'],
        links: [{ label: 'Abrir Imagens e sons', route: '/jogos/infinito/arquivos' }],
      },
      {
        id: 'posicao-do-efeito', question: 'O efeito não aparece em cima do elemental. Como ajusto?',
        steps: ['Abra Jogos > Posição dos efeitos e escolha o elemental.', 'Arraste o efeito na prévia, ou use as barras dos dois eixos, até a cruz amarela ficar onde você quer. Depois salve.'],
        notes: ['Pare num quadro para acertar com calma, e confira também em “Ver no celular”.', 'Só vale para efeitos com imagem própria: os do jogo ocupam a tela inteira.'],
        links: [{ label: 'Abrir a Posição dos efeitos', route: '/jogos/infinito/posicao' }],
      },
      {
        id: 'textos-do-jogo', question: 'Como mudo os nomes e as frases do jogo?',
        steps: ['O nome, a raridade e o poder de cada elemental ficam em Jogos > Elementais; os personagens e as músicas, nas páginas deles; o resto, em Jogos > Textos e guia.', 'Escreva e salve. Em branco, volta ao original.'],
        notes: ['Os nomes das moedas em branco seguem o FortCards.'],
        links: [{ label: 'Abrir os Textos', route: '/jogos/infinito/textos' }, { label: 'Abrir os Elementais', route: '/jogos/infinito/elementais' }],
      },
    ],
  },
  {
    title: 'Auditoria e métricas',
    questions: [
      {
        id: 'quem-mudou', question: 'Como descubro quem mudou alguma coisa?',
        steps: ['Abra Ferramentas > Auditoria.', 'Filtre por área, pessoa ou data, ou busque pelo nome do item.', 'Abra “campos mudaram” para ver o valor de antes e o de depois.'],
        notes: ['Entra o que é feito no painel e o que a equipe faz pelos comandos. O que os jogadores fazem, como abrir pacotinhos, não entra.', 'Os registros ficam 12 meses e começam na data em que a auditoria foi publicada.', 'Para receber parte disso no Telegram, clique em “Enviar ao Telegram” e marque as áreas.'],
        links: [{ label: 'Abrir a Auditoria', route: '/auditoria' }],
      },
      {
        id: 'metricas-grupos', question: 'De onde vêm as métricas dos grupos?',
        notes: ['O GuardaOi conta as mensagens, as entradas e as saídas dos grupos em que está ligado como administrador. Só a quantidade é guardada, nunca o texto.', 'Comandos, mensagens apagadas pelos filtros e posts do canal vinculado não contam.', 'A contagem começa quando é publicada: o Telegram não informa o que passou.', 'A comparação só aparece quando o período anterior inteiro já foi contado.'],
        links: [{ label: 'Abrir as Métricas', route: '/metricas' }],
      },
    ],
  },
];

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Perguntas que têm todas as palavras buscadas, sem diferenciar acentos. */
export function findQuestions(topics: HelpTopic[], search: string): HelpTopic[] {
  const words = plain(search).split(/\s+/).filter(Boolean);
  if (!words.length) return topics;
  return topics
    .map((topic) => ({ ...topic, questions: topic.questions.filter((item) => {
      const text = plain([topic.title, item.question, ...(item.steps ?? []), ...(item.notes ?? [])].join(' '));
      return words.every((word) => text.includes(word));
    }) }))
    .filter((topic) => topic.questions.length);
}
