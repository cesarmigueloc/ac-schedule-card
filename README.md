# AC Schedule Card

[English](README.en.md)

Card Lovelace para criar programas semanais para um ar condicionado (`climate`). Cada programa tem dias, hora de início, duração, modo, temperatura e velocidade. Os programas ficam guardados num helper **Horário** (`schedule`) do Home Assistant. Um blueprint de automação liga o AC no início de cada programa e desliga-o no fim.

- Liga e desliga cada programa com um interruptor, sem o apagar.
- Aceita programas que passam da meia-noite e não deixa criar programas sobrepostos.
- Pode ficar em pausa com um modo de férias (só no blueprint, ou também como aviso no card).
- Usa as cores do tema e não força fundo, borda nem raio no `ha-card`, por isso funciona com card-mod.
- Os textos estão em português e inglês, conforme o idioma do utilizador.

## Capturas de ecrã

| | |
|---|---|
| <img src="https://raw.githubusercontent.com/cesarmigueloc/ac-schedule-card/main/docs/images/list-dark.png" width="420" alt="Lista de programas, tema escuro"> | <img src="https://raw.githubusercontent.com/cesarmigueloc/ac-schedule-card/main/docs/images/list-light.png" width="420" alt="Lista de programas em pausa, tema claro"> |
| <img src="https://raw.githubusercontent.com/cesarmigueloc/ac-schedule-card/main/docs/images/edit-dark.png" width="420" alt="Editar um programa, tema escuro"> | <img src="https://raw.githubusercontent.com/cesarmigueloc/ac-schedule-card/main/docs/images/edit-mobile-light.png" width="300" alt="Editar um programa num telemóvel, tema claro"> |

O card adapta-se à largura que tem, não à do ecrã. Abaixo de 420px, os campos passam para duas colunas. As capturas foram feitas com [docs/demo.html](docs/demo.html), uma página de teste com dados simulados.

## Requisitos

- Home Assistant 2024.10 ou mais recente.
- Para guardar programas, o utilizador tem de ser **administrador**, porque o card usa `schedule/update`. Os outros utilizadores só veem os programas.

## Instalação

### HACS

1. HACS → menu ⋮ → **Repositórios personalizados** → adiciona o URL deste repositório com a categoria **Dashboard**.
2. Procura **AC Schedule Card**, instala e recarrega o browser.

### Manual

1. Copia `dist/ac-schedule-card.js` para `config/www/ac-schedule-card/`.
2. Em **Definições → Painéis → Recursos**, adiciona `/local/ac-schedule-card/ac-schedule-card.js` como **Módulo JavaScript**.

## Configuração

Para cada AC:

1. **Horário**: em **Definições → Dispositivos e serviços → Ajudantes → Criar ajudante → Horário**, cria um horário vazio, por exemplo "Programação AC Sala". Não lhe adiciones blocos à mão, porque o card trata disso.

   Em alternativa, o card cria-o por ti: no editor visual, escolhe o AC e carrega em **Criar horário**. O botão só aparece a administradores. Nesse caso, cria o card (passo 4) antes da automação.
2. **Temporizador**: em **Ajudantes → Temporizador**, cria um temporizador com **Restaurar** ligado, por exemplo "Programa AC Sala".
3. **Automação**: importa o blueprint, cria uma automação a partir dele e escolhe o horário, o AC e o temporizador.

   [![Importar blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fcesarmigueloc%2Fac-schedule-card%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Fac_schedule.yaml)

   Ou importa à mão o URL `https://github.com/cesarmigueloc/ac-schedule-card/blob/main/blueprints/automation/ac_schedule.yaml`.
4. **Card**: no dashboard, **Editar → Adicionar cartão**, procura **AC Schedule Card** e escolhe o AC e o horário no editor visual. Também podes usar YAML:

```yaml
type: custom:ac-schedule-card
entity: climate.ac_sala
schedule: schedule.programacao_ac_sala
```

| Opção | Obrigatória | Descrição |
|---|---|---|
| `entity` | sim | A entidade `climate`. Os modos e as velocidades disponíveis vêm dela. |
| `schedule` | sim | O helper `schedule` deste AC. Aceita `schedule.xxx` ou só `xxx`. |
| `pause_entities` | não | Lista de entidades. Se alguma estiver `on` ou `armed_vacation`, o card mostra "Em pausa". Isto é só um aviso: quem impede o AC de ligar são as condições de pausa do blueprint. |
| `title` | não | Título da secção (por omissão "PROGRAMAÇÃO"). |

### Blueprint

| Entrada | Descrição |
|---|---|
| Horário | O helper `schedule` usado pelo card. |
| Ar condicionado | A entidade `climate`. |
| Temporizador | Um `timer` só para este AC, com Restaurar ligado. |
| Condições de pausa | Opcional. Se alguma for verdadeira, os programas não ligam o AC. Por exemplo, um `input_boolean` de férias ligado ou um alarme em `armed_vacation`. |
| Ações em caso de falha | Opcional. Correm se o AC não confirmar o modo, a temperatura ou a velocidade depois de 3 tentativas, ou se não desligar depois de 5 tentativas. A variável `message` tem a descrição. Por exemplo, `notify.mobile_app_…` com `message: "{{ message }}"`. |

Comportamento:

- No início de um programa, o blueprint define o modo, a temperatura e a velocidade (até 3 tentativas) e inicia o temporizador com a duração do programa.
- Quando o temporizador acaba, desliga o AC (até 5 tentativas, com 1 minuto entre elas).
- Se desligares o AC à mão, o temporizador é cancelado.
- Se desligares o programa no card enquanto está a correr, o AC desliga logo.
- Depois de reiniciar o Home Assistant, só retoma programas que começaram há menos de 15 minutos.

## Formato dos dados

Cada programa corresponde a blocos do horário com o mesmo `data.p`:

```yaml
data: { p: p1a2b3c, ini: "07:00", dur: 60, ativo: true, modo: heat, temp: 21, vent: auto }
```

Um programa que passa da meia-noite gera também um bloco `00:00` no dia seguinte. Os blocos sem `data.p` não são alterados pelo card.

## Testes

```bash
node test/progs.test.mjs
```

## Licença

[MIT](LICENSE)
