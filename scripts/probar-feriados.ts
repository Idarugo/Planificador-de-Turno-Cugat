import { feriadosChile, feriadosDelMes } from '../src/lib/feriados'
for (const anio of [2025, 2026, 2027]) {
  console.log(`\n=== ${anio} ===`)
  for (const f of feriadosChile(anio)) {
    const dow = ['Do','Lu','Ma','Mi','Ju','Vi','Sa'][new Date(anio, f.mes-1, f.dia).getDay()]
    console.log(`  ${String(f.dia).padStart(2,'0')}-${String(f.mes).padStart(2,'0')} ${dow}  ${f.nombre}${f.irrenunciable?' (irren.)':''}`)
  }
}
console.log('\nJulio 2026:', JSON.stringify(feriadosDelMes(7, 2026)))
console.log('Junio 2026:', Object.keys(feriadosDelMes(6, 2026)))
