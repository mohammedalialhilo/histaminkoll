import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../../src/App'
import { AnalyzerTool } from '../../src/components/analyzer/AnalyzerTool'

describe('HistaminKolls manuella gränssnitt', () => {
  it('visar svensk introduktion och båda inmatningssätten', () => {
    render(<App />)

    expect(screen.getByRole('heading', { level: 1, name: 'HistaminKoll' })).toBeInTheDocument()
    expect(document.querySelector('.brand__logo img')).toHaveAttribute(
      'src',
      expect.stringContaining('histaminkoll-logo.png'),
    )
    expect(
      screen.getByText(
        'Klistra in ingredienser eller skanna en förpackning för att jämföra dem med HistaminKolls SIGHI-baserade kompatibilitetsdata.',
      ),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Skriv ingredienser/i })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByRole('button', { name: /Skanna ingredienslista/i })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    expect(screen.getByLabelText('Ingrediensförteckning')).toHaveAttribute(
      'placeholder',
      'Ingredienser: vatten, vetemjöl, tomat, citronsyra (E330)',
    )
    expect(screen.getByRole('button', { name: 'Analysera ingredienser' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Rensa' })).toBeDisabled()
  })

  it('analyserar inte medan användaren skriver men visar ett komplett resultat efter knapptryck', async () => {
    const user = userEvent.setup()
    render(<App />)

    const input = screen.getByLabelText('Ingrediensförteckning')
    await user.type(input, 'broccoli')

    expect(
      screen.queryByRole('heading', { name: 'Histaminkompatibilitetsindex' }),
    ).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Analysera ingredienser' }))

    expect(
      screen.getByRole('heading', { name: 'Histaminkompatibilitetsindex' }),
    ).toBeInTheDocument()
    expect(
      screen.getAllByLabelText('Index 0. Låg risk. Tolereras väl enligt källistan.'),
    ).toHaveLength(2)
    expect(screen.getByRole('heading', { level: 4, name: 'broccoli' })).toBeInTheDocument()
    expect(screen.getByText(/Din text:/)).toHaveTextContent('broccoli')
    expect(screen.getByText('Vegetabiliska livsmedel / Grönsaker')).toBeInTheDocument()
    expect(screen.getByText('Källa: SIGHI, sida 9')).toBeInTheDocument()
  })

  it('visar totalindex och delstatus när någon ingrediens är okänd', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.type(
      screen.getByLabelText('Ingrediensförteckning'),
      'tomat, okänd testingrediens',
    )
    await user.click(screen.getByRole('button', { name: 'Analysera ingredienser' }))

    expect(
      screen.getAllByLabelText('Index 2. Hög risk. Dålig tolerans.'),
    ).toHaveLength(2)
    expect(
      screen
        .getByRole('heading', { name: 'Histaminkompatibilitetsindex' })
        .closest('.summary-card'),
    ).toHaveClass('summary-card--orange')
    expect(
      screen.getByRole('heading', { level: 4, name: 'tomat' }).closest('article'),
    ).toHaveClass('ingredient-result--orange')
    expect(
      screen.getByText('1 ingrediens kunde inte matchas tillförlitligt.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Osäkert / okänt' })).toBeInTheDocument()
    expect(screen.getAllByText('Okänd ingrediens')).not.toHaveLength(0)
    expect(
      screen.getAllByText('Ingrediensen kunde inte matchas tillförlitligt mot databasen.'),
    ).not.toHaveLength(0)
  })

  it('märker tomatpuré som härledd och visar ärvda källflaggor utan att felcitera SIGHI', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.type(screen.getByLabelText('Ingrediensförteckning'), 'tomatpuré')
    await user.click(screen.getByRole('button', { name: 'Analysera ingredienser' }))

    expect(screen.getByText('Härledd bedömning')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 4, name: 'tomatpuré' })).toBeInTheDocument()
    expect(screen.getByText('Härledd från: tomat')).toBeInTheDocument()
    expect(
      screen.getByText(/tomatpuré finns inte som en egen post i källistan/iu),
    ).toBeInTheDocument()
    expect(screen.getByText('Ärvda källflaggor')).toBeInTheDocument()
    const inheritedFlags = screen.getByRole('list', {
      name: 'Ärvda flaggor för tomatpuré',
    })
    expect(within(inheritedFlags).getByText('Hög histaminhalt')).toBeInTheDocument()
    expect(within(inheritedFlags).getByText('Histaminfrisättare')).toBeInTheDocument()
    expect(screen.getByText('Källa: SIGHI – tomat, sida 11')).toBeInTheDocument()
    expect(screen.queryByText(/SIGHI-rating för tomatpuré/iu)).not.toBeInTheDocument()
  })

  it('visar validering för tom inmatning och flyttar fokus till textfältet', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('button', { name: 'Analysera ingredienser' }))

    const input = screen.getByLabelText('Ingrediensförteckning')
    expect(input).toHaveFocus()
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(
      screen.getByRole('alert'),
    ).toHaveTextContent('Skriv eller klistra in minst en ingrediens innan du analyserar.')
  })

  it('avvisar en inmatning med enbart skiljetecken', async () => {
    const user = userEvent.setup()
    render(<App />)

    const input = screen.getByLabelText('Ingrediensförteckning')
    await user.type(input, ', ; () --- !!!')
    await user.click(screen.getByRole('button', { name: 'Analysera ingredienser' }))

    expect(input).toHaveFocus()
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Ingen ingrediens kunde identifieras. Skriv minst ett ingrediensnamn.',
    )
    expect(
      screen.queryByRole('heading', { name: 'Histaminkompatibilitetsindex' }),
    ).not.toBeInTheDocument()
  })

  it('visar Kan inte bedömas när samtliga ingredienser är okända', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.type(
      screen.getByLabelText('Ingrediensförteckning'),
      'okänd alfaingrediens, okänd betaingrediens',
    )
    await user.click(screen.getByRole('button', { name: 'Analysera ingredienser' }))

    const summary = screen
      .getByRole('heading', { name: 'Histaminkompatibilitetsindex' })
      .closest('.summary-card')
    expect(summary).not.toBeNull()
    expect(
      screen.getByLabelText(
        'Index -. Kan inte bedömas. Inga ingredienser kunde matchas tillförlitligt.',
      ),
    ).toBeInTheDocument()
    expect(
      screen.getAllByText('Okänd ingrediens', {
        selector: '.ingredient-result__status',
      }),
    ).toHaveLength(2)
    expect(within(summary as HTMLElement).queryByText('Låg risk')).not.toBeInTheDocument()
  })

  it('visar ett begripligt fel om ingrediensdatabasen inte kan läsas', async () => {
    const user = userEvent.setup()
    render(
      <AnalyzerTool
        analyze={() => {
          throw new Error('trasigt dataset')
        }}
      />,
    )

    await user.type(screen.getByLabelText('Ingrediensförteckning'), 'broccoli')
    await user.click(screen.getByRole('button', { name: 'Analysera ingredienser' }))

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Ingrediensdatabasen kunde inte läsas. Ladda om sidan och försök igen.',
    )
  })

  it('markerar ett tidigare resultat som inaktuellt och kan rensa formuläret', async () => {
    const user = userEvent.setup()
    render(<App />)

    const input = screen.getByLabelText('Ingrediensförteckning')
    await user.type(input, 'broccoli')
    await user.click(screen.getByRole('button', { name: 'Analysera ingredienser' }))
    await user.type(input, ', tomat')

    expect(
      screen.getByText(
        'Texten har ändrats sedan analysen. Analysera igen för ett uppdaterat resultat.',
      ),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Rensa' }))

    expect(input).toHaveValue('')
    expect(input).toHaveFocus()
    expect(
      screen.queryByRole('heading', { name: 'Histaminkompatibilitetsindex' }),
    ).not.toBeInTheDocument()
  })

  it('låter användaren välja det lokala skanningsläget', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('button', { name: /Skanna ingredienslista/i }))

    expect(screen.getByLabelText('Ingrediensförteckning')).not.toBeVisible()
    expect(
      screen.getByRole('heading', { name: 'Fotografera eller välj en bild' }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Välj bild')).toBeInTheDocument()
    expect(screen.getByLabelText('Ta foto')).toHaveAttribute('capture', 'environment')
    expect(
      screen.getByText('Bilden behandlas lokalt i din webbläsare.'),
    ).toBeInTheDocument()
  })

  it('förklarar symboler, indexets innebörd, datakälla och ansvarsgräns', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.type(screen.getByLabelText('Ingrediensförteckning'), 'tomat')
    await user.click(screen.getByRole('button', { name: 'Analysera ingredienser' }))
    await user.click(screen.getByText('Vad betyder symbolerna?'))

    expect(screen.getAllByText('Hög histaminhalt')).not.toHaveLength(0)
    expect(screen.getAllByText('Histaminfrisättare')).not.toHaveLength(0)
    expect(screen.getByText('Färskhetskänslig')).toBeInTheDocument()
    expect(screen.getByText('Andra biogena aminer')).toBeInTheDocument()
    expect(screen.getByText('DAO-/enzymblockerare')).toBeInTheDocument()
    expect(screen.getByText(/är inte en mätning av faktisk histaminhalt/i)).toBeInTheDocument()
    expect(screen.getByText('Okända ingredienser gör analysen ofullständig.')).toBeInTheDocument()
    expect(screen.getByText(/SIGHI – Lista över livsmedelskompatibilitet/)).toBeInTheDocument()
    expect(screen.getAllByText(/2024-08-29/)).toHaveLength(2)
    expect(screen.getByText(/ersätter inte medicinsk bedömning/i)).toBeInTheDocument()
  })

  it('visar källans granskningsstatus utan att tolka en odefinierad markering', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.type(screen.getByLabelText('Ingrediensförteckning'), 'cornflakes')
    await user.click(screen.getByRole('button', { name: 'Analysera ingredienser' }))

    expect(
      screen.getByText(
        'Källposten innehåller en odefinierad markering som inte har tolkats. Indexet återges oförändrat från källistan.',
      ),
    ).toBeInTheDocument()
  })

  it('visar processvarning och håller spårinformation separat', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.type(
      screen.getByLabelText('Ingrediensförteckning'),
      'ekologisk rökt broccoli. Kan innehålla spår av tomat.',
    )
    await user.click(screen.getByRole('button', { name: 'Analysera ingredienser' }))

    expect(
      screen.getByText(
        'Bearbetning eller färskhet kan påverka resultatet. Källans index har inte ändrats.',
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Kan innehålla / spårinformation' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        'Spårinformation hålls separat. HistaminKoll ersätter inte bedömning av allergivarningar.',
      ),
    ).toBeInTheDocument()
  })

  it('ger varje indexnivå en komplett tillgänglig etikett med både färgoberoende texter', () => {
    render(<App />)

    const accessibleLabels = [
      'Index 0. Tolereras väl enligt källistan. Förenklad risknivå: Låg risk.',
      'Index 1. Måttlig tolerans. Förenklad risknivå: Viss risk.',
      'Index 2. Dålig tolerans. Förenklad risknivå: Hög risk.',
      'Index 3. Mycket dålig tolerans. Förenklad risknivå: Mycket hög risk.',
      'Index ?. Otillräcklig eller motsägelsefull information. Förenklad risknivå: Osäkert.',
      'Index -. Ingen generell bedömning möjlig. Förenklad risknivå: Kan inte bedömas generellt.',
    ]

    for (const name of accessibleLabels) {
      expect(screen.getByRole('listitem', { name })).toBeInTheDocument()
    }
  })
})
