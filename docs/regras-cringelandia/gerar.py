import json, html, os
BASE=os.path.dirname(os.path.abspath(__file__))
COLOR=0xE60067
FOOTER="Cringelândia • Regras oficiais • pyxie.com.br/termos • pyxie.com.br/privacidade"
embeds=[
{
"title":"📜 Regras da Cringelândia — 1/8 • Base, liberdade e lei",
"description":"A Cringelândia é uma comunidade brasileira de acolhimento para pessoas neurodivergentes e para quem está passando por um momento difícil. Aqui tem arte, estudos, jogos e espaços de apoio. Permanecer no servidor, usar a verificação das regras ou enviar materiais nos canais públicos significa aceitar estas regras, os Termos de Uso e a Política de Privacidade.",
"fields":[
("⚖️ Base legal","Seguimos a lei brasileira e os Termos do Discord: ECA (Lei 8.069/1990) e Lei 14.811/2024; Estatuto da Pessoa com Deficiência (Lei 13.146/2015); LGPD (Lei 13.709/2018); Direitos Autorais (Lei 9.610/1998); Código Civil (Lei 10.406/2002), art. 20; e Marco Civil da Internet (Lei 12.965/2014)."),
("🚫 Discriminação não entra","Discriminação, hostilidade, humilhação, preconceito ou capacitismo contra qualquer pessoa são proibidos e punidos pela moderação. Brincadeira aqui mexe com situação, nunca com traço, diagnóstico, corpo ou identidade de alguém."),
("🗣️ Pronome é escolha, não obrigação","Ninguém é obrigado a usar pronome neutro. Tratar alguém por **você** ou pelo nome é sempre válido. Quem quiser usar pronome neutro pode usar. Ninguém será julgado ou punido por usar ou por não usar; a moderação age contra provocação e hostilidade, não contra a escolha de linguagem."),
("🏷️ Tags sensíveis","Neurodivergência, pronomes e saúde são escolha da própria pessoa. Ninguém recebe tag sensível por imposição, e ninguém deve expor diagnóstico ou condição de outra pessoa."),
("🔗 Páginas de referência","[Termos de uso](https://pyxie.com.br/termos) • [Wiki da Cringelândia](https://pyxie.com.br/wiki)"),
],
"color":COLOR,"footer":{"text":FOOTER}
},
{
"title":"🌺 Regras da Cringelândia — 2/8 • Convivência e ambiente seguro",
"description":"Hiperfocos são bem-vindos. Cada pessoa conversa no seu ritmo, e dificuldade com tom de brincadeira não é motivo de zombaria.",
"fields":[
("🤝 Respeito mútuo","Sem xingamento dirigido, perseguição, deboche repetido, exposição vexatória ou grupinhos hostis para isolar alguém. Discordar pode; transformar uma pessoa em alvo, não."),
("💬 DM só com permissão","Não perturbe membros no privado sem autorização prévia. Pedido para parar encerra a conversa. Print de conversa privada só pode ser compartilhado para denúncia à staff ou quando a outra pessoa autorizar."),
("🧩 Neurodivergência","Zombaria, preconceito ou capacitismo têm tolerância zero. Não diagnostique outra pessoa, não cobre laudo e não use condição de saúde como insulto ou piada."),
("👤 Identidade e imagem","Não publique foto, nome real, endereço, escola, local de trabalho ou outro dado pessoal de alguém sem consentimento. Uso ofensivo ou vexatório de imagem é proibido."),
("🔞 Conteúdo adulto","Conteúdo adulto só onde o canal permitir e somente entre maiores de 18 anos. Fora dos espaços +18, mantenha o conteúdo adequado para adolescentes a partir de 13 anos."),
("🔗 Páginas de referência","[Página da Cringelândia](https://pyxie.com.br/cringelandia) • [Wiki](https://pyxie.com.br/wiki)"),
],
"color":COLOR,"footer":{"text":FOOTER}
},
{
"title":"🚸 Regras da Cringelândia — 3/8 • Menores, ECA e canais protegidos",
"description":"Proteção de crianças e adolescentes é inegociável. A idade é informada pela própria pessoa na entrada, sem verificação de documentos; a staff revê casos suspeitos.",
"fields":[
("🎂 Idade mínima","A idade mínima do Discord no Brasil é **13 anos completos**. Menor de 13 anos identificado será removido do servidor."),
("🧱 Separação por idade","Canais adultos e canais de desabafos/temas sensíveis profundos ficam bloqueados para menores de 18 anos. Mentir a idade para acessar espaço +18 gera punição."),
("📸 Rosto e corpo","Foto de rosto ou identificador físico só pode ser compartilhado por maiores de 18 anos, em canal fechado +18. Menor de 18 anos não pode enviar foto do rosto ou do corpo em nenhuma área do servidor; o conteúdo será excluído e haverá advertência."),
("⛔ Grooming e assédio","Abordagem imprópria, pedido de foto íntima, conversa sexual ou DM não consentida direcionada a menor gera **banimento sumário e irrevogável**, com preservação de registros e cooperação com as autoridades competentes."),
("👨‍👩‍👧 Responsáveis","Pais e responsáveis podem conhecer o servidor, falar com a staff e pedir exclusão imediata de conteúdo sobre quem está sob sua responsabilidade pelo e-mail **cringe.support@gmail.com** ou por ticket. Não existe modo discreto para esconder atividade de responsáveis."),
("🧑‍⚕️ Profissionais verificados","Profissionais de saúde, direito, proteção e educação só recebem cargo verificado após conferência de registro profissional. Profissional verificado não conversa em privado com menor de idade."),
("🔗 Páginas de referência","[Pais e profissionais](https://pyxie.com.br/pais-e-profissionais) • [Termos de uso](https://pyxie.com.br/termos)"),
],
"color":COLOR,"footer":{"text":FOOTER}
},
{
"title":"❤️‍🩹 Regras da Cringelândia — 4/8 • Acolhimento e crise",
"description":"Nosso lema é o acolhimento de pessoas que sofrem: um lugar seguro para quem acha que o mundo é barulhento demais. A comunidade acolhe, mas não substitui atendimento médico, psicológico ou psiquiátrico profissional.",
"fields":[
("🆘 Crise agora","**CVV 188** — gratuito, confidencial e 24h no Brasil, também em cvv.org.br. **SAMU 192** para emergência de saúde. **Polícia 190** para emergência e risco imediato."),
("📞 Direitos e denúncia","**Disque 100** para violência contra crianças, adolescentes e pessoas com deficiência. **Ligue 180** para atendimento à mulher em situação de violência. Conselho Tutelar da sua cidade protege crianças e adolescentes."),
("🌍 Fora do Brasil","Em Portugal, SOS Voz Amiga atende 24h. Em outros países, procure uma linha local de crise ou o serviço de emergência local."),
("🧭 Como agir aqui","Em crise, a staff acolhe sem ironia e orienta para ajuda profissional. Não faça diagnóstico, não prescreva remédio, não prometa sigilo absoluto diante de risco grave e não transforme sofrimento alheio em conteúdo."),
("🔗 Páginas de referência","[Pais e profissionais](https://pyxie.com.br/pais-e-profissionais) • [Wiki](https://pyxie.com.br/wiki)"),
],
"color":COLOR,"footer":{"text":FOOTER}
},
{
"title":"🧩 Regras da Cringelândia — 5/8 • Neurodivergentes",
"description":"A Cringelândia é uma comunidade pró-neurodivergência. Ela nasceu para pessoas neurodivergentes — autismo (TEA), TDAH, AH/SD e outras neurodivergências — e também acolhe quem está passando por um momento difícil. Neurodivergência aqui não é defeito, doença ou problema a tolerar: é parte de quem a pessoa é, e a casa foi feita pensando nela primeiro.",
"fields":[
("💜 Preferência declarada","Entre o conforto de quem é neurodivergente e a conveniência de quem não é, a Cringelândia escolhe o conforto de quem é neurodivergente. Acessibilidade, previsibilidade e respeito ao ritmo de cada um vêm antes de pressa, ironia e costume dos outros. Quem entra sabendo disso é bem-vindo; quem quer zombar, corrigir ou \u201cnormalizar\u201d alguém não tem lugar aqui."),
("🌺 Ritmo próprio","Cada pessoa participa no seu ritmo: falar muito, falar pouco, só ler, sumir por um tempo e voltar depois é normal. Ninguém é obrigado a socializar, responder rápido ou entrar em chamada de voz para fazer parte da comunidade."),
("🔥 Hiperfoco é bem-vindo","Hiperfoco não é defeito nem motivo de vergonha: é assunto, arte, jogo, pesquisa e conversa. Compartilhe o que você ama sem medo de ser chamado de chato por gostar muito de alguma coisa — só respeite o canal certo e o espaço dos outros."),
("🧠 Comunicação direta","Muita gente aqui se comunica de forma direta e literal. Se uma brincadeira, ironia ou indireta não ficou clara, perguntar é permitido e responder com clareza é respeito. Não zombe de quem não pegou o tom, não use a dificuldade de alguém como piada e, se a pessoa pedir para parar, pare."),
("🚫 Capacitismo: tolerância zero","Zombaria, preconceito, capacitismo ou bullying contra neurodivergentes e pessoas com deficiência são proibidos e punidos, podendo resultar em banimento. Isso vale também para diagnóstico alheio: ninguém aqui diagnostica, invalida ou exige laudo de outra pessoa."),
("🏷️ Identidade é escolha da pessoa","Cargos e tags de neurodivergência, pronomes e saúde são escolha de quem usa. Ninguém é obrigado a se expor, provar diagnóstico ou contar a própria história para ser respeitado."),
("🛡️ Sobrecarga e crise sensorial","Em sobrecarga, meltdown ou shutdown, a resposta é acolhimento e espaço, não julgamento. A staff pode reduzir estímulos, mudar a conversa de canal ou pausar a discussão para proteger quem está mal."),
("🔗 Páginas de referência","[Wiki da Cringelândia](https://pyxie.com.br/wiki) • [Página da Cringelândia](https://pyxie.com.br/cringelandia)"),
],
"color":COLOR,"footer":{"text":FOOTER}
},
{
"title":"🎨 Regras da Cringelândia — 6/8 • Arte, IA e direitos autorais",
"description":"Criar é liberdade. A ferramenta é escolha de cada pessoa; copiar a obra de outra pessoa é o limite.",
"fields":[
("🤖 IA é ferramenta permitida","Inteligência artificial pode ser usada para gerar história, ilustrar, editar e criar. Desenhar à mão, escrever sem IA ou misturar métodos também pode. Ninguém será julgado ou perseguido pela ferramenta escolhida, e a comunidade não vai se restringir nem ficar para trás porque alguém é contra IA."),
("🚫 Cópia proibida","Usar IA ou qualquer outro meio para copiar desenho, personagem, texto ou obra de outra pessoa sem permissão é proibido. Salvar, repostar ou utilizar arte autoral de membro sem consentimento explícito também é proibido. A comunidade protege quem foi copiado, remove o conteúdo e pune quem insistir."),
("©️ Direitos do autor","Direitos morais são inalienáveis: crédito e assinatura artística devem ser mantidos. Ao compartilhar voluntariamente nos canais de arte, o autor concede licença não exclusiva e gratuita para exibição comunitária no Museu da Pyxie, no Pinterest oficial e em agregadores de comunidades, sem perder o direito sobre a obra original."),
("💸 Sem exploração comercial","É proibida a comercialização, venda ou exploração econômica direta de arte de membro sem contrato prévio e formal por escrito com o autor."),
("🏆 Arte da Semana","Ilustração autoral postada no canal de artes, com confirmação de participação, pode ir para a galeria do site e votação. A obra mais votada aos domingos às 10h recebe a premiação anunciada no evento."),
("🔗 Páginas de referência","[Termos de uso](https://pyxie.com.br/termos)"),
],
"color":COLOR,"footer":{"text":FOOTER}
},
{
"title":"🔐 Regras da Cringelândia — 7/8 • Privacidade, dados e LGPD",
"description":"Tratamos somente os dados indispensáveis para bot, minigames, economia, tarot, suporte e segurança. Não coletamos senhas, conversas privadas, mensagens de canais não autorizados, telefone ou documentos de identificação.",
"fields":[
("🪪 Dados no Discord","ID de usuário para saldo, itens, títulos e inventário; nome de exibição e avatar para perfil e ranking; ID do servidor para configurações e suporte."),
("🌐 Dados na web","Cookies de sessão e idioma; telemetria com IP anonimizado e navegador para segurança; login do painel pelo Discord pede perfil e lista de servidores, nunca e-mail. O token é descartado após o login e a sessão dura 7 dias."),
("🛡️ Segurança em conversa tensa","Quando duas pessoas trocam muitas respostas em pouco tempo, as últimas mensagens podem passar por ferramenta automática de segurança só para identificar briga. Isso nunca acontece no canal de desabafos e nada é guardado além do registro para a staff."),
("🍪 Cookies e anúncios","O site usa Google AdSense, Analytics e Tag Manager. Cookies de estatística e anúncios só são ativados após aceite; em “só os necessários”, anúncios aparecem sem personalização. A escolha pode ser mudada nas preferências de cookies."),
("⚖️ Bases legais","Execução dos termos e funcionalidades pedidas, legítimo interesse para segurança e combate a fraude/spam, e consentimento quando aplicável, conforme a LGPD. Dados de crianças e adolescentes não são comercializados."),
("🗑️ Seus direitos","Você pode confirmar tratamento, acessar e corrigir dados e pedir eliminação total pelo comando **/py-privacy** (ou `py!privacidade`), por ticket ou pelo e-mail **cringe.support@gmail.com**."),
("🔗 Páginas de referência","[Política de privacidade](https://pyxie.com.br/privacidade)"),
],
"color":COLOR,"footer":{"text":FOOTER}
},
{
"title":"🛡️ Regras da Cringelândia — 8/8 • Moderação, denúncia e contato",
"description":"Decisão grave é sempre de pessoa da staff, nunca só do bot. A Pyxie não bane ninguém sozinha.",
"fields":[
("🔥 Controle de brigas","Quando a conversa esquenta, a Pyxie pode pedir calma, ativar modo lento e, se continuar, pausar as pessoas envolvidas por 15 minutos. Em momentos tensos, filtros de segurança podem segurar mensagens para revisão da staff."),
("🎟️ Denúncia e ticket","Qualquer pessoa pode abrir ticket privado com a staff para denúncia, dúvida, remoção de conteúdo ou pedido de responsável legal. Denúncia de risco envolvendo menor é prioridade."),
("⏱️ Remoção de mídia","Pedidos de exclusão de publicação ou arte sob controle direto da administração são atendidos em até **48 horas úteis**, por ticket ou pelo e-mail **cringe.support@gmail.com**."),
("⚠️ Punições","A staff pode apagar conteúdo, advertir, silenciar, remover cargos, expulsar ou banir conforme gravidade e reincidência. Grooming, exploração infantil, discriminação grave e cópia insistente de obra alheia podem gerar banimento imediato."),
("📄 Documentos oficiais","Termos completos: **pyxie.com.br/termos**. Privacidade: **pyxie.com.br/privacidade**. Pais e profissionais: **pyxie.com.br/pais-e-profissionais**. Wiki: **pyxie.com.br/wiki**."),
("📧 Contato","Suporte e proteção de dados: **cringe.support@gmail.com**. Ao permanecer na Cringelândia, você aceita estas regras e os documentos oficiais ligados a elas."),
("🔗 Páginas de referência","[Termos de uso](https://pyxie.com.br/termos) • [Privacidade](https://pyxie.com.br/privacidade)"),
],
"color":COLOR,"footer":{"text":FOOTER}
},
]
# validate discord limits
for i,e in enumerate(embeds,1):
    total=len(e['title'])+len(e['description'])+len(e['footer']['text'])
    assert len(e['title'])<=256 and len(e['description'])<=4096 and len(e['fields'])<=25
    for n,v in e['fields']:
        assert len(n)<=256, (i,n,len(n))
        assert len(v)<=1024, (i,n,len(v))
        total+=len(n)+len(v)
    assert total<=6000, (i,total)
    print(i,total)
with open(os.path.join(BASE,'embeds.json'),'w',encoding='utf-8') as f: json.dump({'embeds':[{**e,'fields':[f if isinstance(f,dict) else {'name':f[0],'value':f[1],'inline':False} for f in e['fields']],'image':{'url':f'attachment://banner-{i}.png'}} for i,e in enumerate(embeds,1)]},f,ensure_ascii=False,indent=2)
with open(os.path.join(BASE,'regras.md'),'w',encoding='utf-8') as f:
    for e in embeds:
        f.write(f"## {e['title']}\n\n{e['description']}\n\n")
        for n,v in e['fields']: f.write(f"### {n}\n{v}\n\n")
        f.write(f"_{e['footer']['text']}_\n\n---\n\n")

def md(s):
    s=html.escape(s)
    s=s.replace('**','<strong>',1)
    while '**' in s: s=s.replace('**','</strong>',1).replace('**','<strong>',1)
    s=s.replace('`','<code>',1)
    while '`' in s: s=s.replace('`','</code>',1).replace('`','<code>',1)
    return s

def page(items,fn):
    cards=''
    for e in items:
        fields=''.join(f'<div class="field"><div class="fname">{md(n)}</div><div class="fval">{md(v)}</div></div>' for n,v in e['fields'])
        cards+=f'''<div class="msg"><div class="avatar">P</div><div class="body"><div class="head"><span class="name">Pyxie</span><span class="bot">BOT</span><span class="time">hoje às 09:05</span></div><div class="embed"><div class="title">{md(e['title'])}</div><div class="desc">{md(e['description'])}</div>{fields}<div class="footer">{md(e['footer']['text'])}</div></div></div></div>'''
    doc=f'''<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><style>
*{{box-sizing:border-box}}body{{margin:0;background:#313338;color:#dbdee1;font-family:"Noto Sans",Arial,sans-serif;padding:28px}}
.msg{{display:flex;gap:14px;margin:0 auto 26px;max-width:820px}}.avatar{{width:44px;height:44px;border-radius:50%;background:#e60067;color:white;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:22px;flex:0 0 auto}}
.body{{flex:1;min-width:0}}.head{{margin:2px 0 6px}}.name{{color:#f2f3f5;font-weight:700}}.bot{{background:#5865f2;color:white;border-radius:4px;font-size:10px;font-weight:700;padding:2px 5px;margin-left:7px;vertical-align:2px}}.time{{color:#949ba4;font-size:12px;margin-left:8px}}
.embed{{background:#2b2d31;border-left:4px solid #e60067;border-radius:4px;padding:16px 18px 14px;max-width:760px}}
.title{{color:#f2f3f5;font-size:19px;font-weight:800;line-height:1.3;margin-bottom:9px}}.desc{{font-size:15px;line-height:1.45;margin-bottom:14px}}
.field{{margin-top:13px}}.fname{{color:#f2f3f5;font-size:15px;font-weight:800;margin-bottom:3px}}.fval{{font-size:15px;line-height:1.45}}
.footer{{color:#949ba4;font-size:12px;margin-top:16px}}code{{background:#1e1f22;border-radius:4px;padding:1px 5px}}
</style></head><body>{cards}</body></html>'''
    open(os.path.join(BASE,fn),'w',encoding='utf-8').write(doc)
page(embeds[:3],'preview-1.html')
page(embeds[3:5],'preview-2.html')
page(embeds[5:],'preview-3.html')
print('ok')
