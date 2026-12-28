const breeds = {
  husky: ['#414651', '#4699bd'],
  beagle: ['#bd7029', '#512f20'],
  bernard: ['#783e28', '#472516'],
  dalmatian: ['#29262a', '#513020']
}

// Paint the two parts only when the model changes.
function paint(canvas, breed, head) {
  canvas.width = canvas.height = 360
  const c = canvas.getContext('2d')
  c.scale(3, 3)
  const [coat, iris] = breeds[breed]
  const white = '#eddfcc'
  const black = '#211c1b'
  const husky = breed === 'husky'
  const spotted = breed === 'dalmatian'

  function oval(x,y,w,h,color,angle=0) {
    c.beginPath()
    c.ellipse(x,y,w,h,angle,0,Math.PI*2)
    c.fillStyle = color
    c.fill()
  }
  function round(x,y,w,h,color,angle=0) {
    const light = c.createRadialGradient(x-w*.35,y-h*.52,0,x,y,Math.max(w,h)*1.15)
    light.addColorStop(0,'#fff5dc')
    light.addColorStop(.28,color)
    light.addColorStop(1,'#291c18')
    oval(x,y,w,h,light,angle)
  }
  function patch(path,color) {
    c.fillStyle = color
    c.fill(new Path2D(path))
  }

  if (!head) {
    oval(60,110,56,8,'#080504a8')
    round(60,86,40,23,white)
    for (const side of [-1,1]) {
      round(60+33*side,93,15,15,spotted?white:coat)
      round(60+22*side,91,11,22,white,-side*.21)
      round(60+24*side,104,14,8,white)
      for (let i=-1;i<=1;i++) oval(60+24*side+i*6,107,1,3,'#57443c95')
      if (spotted) oval(60+30*side,86,5,4,black)
    }
    round(60,83,18,21,white)
    oval(60,71,26,6,'#541d13')
    oval(60,69,26,4,'#a7371e')
    round(60,77,5,5,'#cb9343')
    return
  }

  if (husky) {
    for (const side of [-1,1]) {
      c.save()
      c.translate(60,0)
      c.scale(side,1)
      patch('M13 25 Q24 1 36 2 Q44 5 39 36Z',coat)
      patch('M21 25 Q29 9 34 8 L34 31Z','#bb9384')
      c.restore()
    }
  }
  round(60,40,38,33,white)
  if (!spotted) {
    for (const side of [-1,1]) {
      c.save()
      c.translate(60,0)
      c.scale(side,1)
      patch('M3 9 Q36 9 38 39 Q39 51 31 57 Q27 44 14 49 Q3 43 7 28Z',coat)
      if (husky) oval(20,29,9,4,white,-.3)
      if (breed === 'bernard') oval(19,39,14,12,black)
      c.restore()
    }
  } else {
    for (const [x,y,r] of [[36,24,5],[52,13,3],[74,21,4],[85,32,8],[32,47,5],[88,52,4]])
      oval(x,y,r,r*.83,black)
  }
  for (const side of [-1,1]) {
    if (!husky) {
      const x = 60+side*37
      round(x,41,13,28,spotted?white:coat,-side*.36)
      if (spotted) {
        oval(x,28,5,7,black)
        oval(x+side*5,53,6,5,black)
        oval(x-side*3,45,3,4,black)
      }
    }
    const x = 60+side*17
    oval(x,39,8,8,black)
    oval(x,40,6,6,iris)
    oval(x,39,4,5,'#080706')
    oval(x-2,36,2,2,'#fff9e6')
  }
  round(60,60,15,11,'#aa8c79')
  oval(60,61,11,7,black)
  oval(60,66,6,5,'#b15548')
  for (const side of [-1,1]) {
    round(60+side*10,54,14,11,white)
    for (let i=0;i<3;i++) oval(60+side*(12+i*3),54+i%2*3,1,1,'#624f41')
  }
  oval(60,52,1,10,black)
  round(60,48,10,7,black)
  oval(57,45,4,1.4,'#b8aba0')
}

// The glass case is fixed to the dashboard. The water and hull move inside it.
function sailboat() {
  const sprite = document.createElement('canvas')
  sprite.width = 180
  sprite.height = 100
  const c = sprite.getContext('2d')
  c.scale(2,2)
  c.strokeStyle = '#281614'
  c.lineWidth = 1.4
  for (const [x,top,w] of [[26,13,16],[47,4,20],[68,15,12]]) {
    c.beginPath()
    c.moveTo(x,top)
    c.lineTo(x,40)
    c.stroke()
    const sail = c.createLinearGradient(x-w,0,x+6,0)
    sail.addColorStop(0,'#1b1515')
    sail.addColorStop(.7,'#49302a')
    sail.addColorStop(1,'#15141a')
    c.fillStyle = sail
    c.fill(new Path2D(`M${x} ${top+2} q-4 9 ${-w} 19 l${w+6} 1 q-3 -13 -6 -20`))
    c.fillStyle = '#af4129'
    c.fill(new Path2D(`M${x} ${top} l-10 2 10 3Z`))
  }
  c.strokeStyle = '#35251e'
  c.stroke(new Path2D('M4 35 L26 13 47 4 68 15 84 32'))
  c.fillStyle = '#171318'
  c.fill(new Path2D('M4 33 Q44 40 85 30 L79 42 Q42 52 16 43Z'))
  c.strokeStyle = '#cc975a'
  c.stroke(new Path2D('M6 35 Q44 42 84 32'))
  c.fillStyle = '#e6b570'
  for (let x=22;x<76;x+=9) c.fillRect(x,40,3,2)
  return sprite
}

function shipToy(canvas) {
  canvas.width = 600
  canvas.height = 240
  const c = canvas.getContext('2d')
  c.scale(2,2)
  const ship = sailboat()
  const water = c.createLinearGradient(0,40,0,108)
  water.addColorStop(0,'#268792')
  water.addColorStop(.55,'#0e525f')
  water.addColorStop(1,'#061b27')
  const glass = c.createLinearGradient(0,0,300,0)
  glass.addColorStop(0,'#b7eef56b')
  glass.addColorStop(.06,'#19394640')
  glass.addColorStop(.87,'#0a1a2826')
  glass.addColorStop(1,'#b7eef56b')
  const box = new Path2D('M6 21 H294 V110 H6Z')
  let wave=0, flow=0, ripple=0, rippleSpeed=0, time=0
  let x=0, drift=0, heave=0, lift=0, angle=0, spin=0

  function surface(at) {
    const x=at*Math.PI/288
    return 74 + wave*Math.sin(x) + ripple*Math.cos(x*2)
      + 4.2*Math.sin(x*2.35-time*1.65) + 1.8*Math.sin(x*4.1+time*1.12)
  }

  function step(ride,dt,vertical) {
    time+=dt
    // Two standing waves with different frequencies. Both conserve water volume.
    const forcing = 420*ride.roll + 210*ride.pitch
    flow += (48*(forcing-wave) - 2.8*flow)*dt - 85*vertical
    wave = Math.max(-27,Math.min(27,wave+flow*dt))
    rippleSpeed += (-155*ripple-4*rippleSpeed)*dt + 125*vertical
    ripple += rippleSpeed*dt
    drift += (6*(forcing*3-x) - 2.6*drift + flow*.7)*dt
    x += drift*dt
    if (Math.abs(x)>89) {
      x = Math.sign(x)*89
      drift *= -.32
    }
    const slope = (surface(x+32)-surface(x-32))/64
    spin += (95*(slope-angle)-5*spin)*dt
    angle += spin*dt
    lift += (-180*heave-7*lift)*dt + 90*vertical
    heave += lift*dt
  }

  function draw() {
    c.clearRect(0,0,300,120)
    c.fillStyle = '#080605b8'
    c.fillRect(2,111,296,7)
    c.fillStyle = '#90a9ac9c'
    c.fill(new Path2D('M6 21 L19 7 H281 L294 21Z'))
    c.fillStyle = glass
    c.fill(box)
    c.save()
    c.clip(box)
    const line = new Path2D()
    for (let i=0;i<=288;i+=4) line.lineTo(i+6,surface(i-144))
    const pool = new Path2D(line)
    pool.lineTo(294,110)
    pool.lineTo(6,110)
    c.fillStyle = water
    c.fill(pool)
    c.strokeStyle = '#92dfdd'
    c.lineWidth = 2
    c.stroke(line)
    // Traveling crests add visible depth inside the miniature pool.
    c.save()
    c.globalAlpha=.27
    c.lineWidth=1
    for(let band=0;band<3;band++){
      c.beginPath()
      for(let px=8;px<=292;px+=4){
        const py=surface(px-150)+8+band*13+2.5*Math.sin(px*.055-time*1.6+band*1.7)
        if(px===8)c.moveTo(px,py);else c.lineTo(px,py)
      }
      c.strokeStyle=band===0?'#d8ffff':'#74ced0'
      c.stroke()
    }
    c.restore()
    c.save()
    c.translate(150+x,surface(x)+heave)
    c.rotate(angle)
    c.drawImage(ship,-45,-41,90,50)
    c.restore()
    c.fillStyle = '#06283380'
    c.fill(pool)
    c.strokeStyle = '#d7ffffae'
    c.lineWidth = 1
    for (const offset of [-54,52,61]) {
      const px = x+offset
      c.beginPath()
      c.arc(150+px,surface(px)-1,offset===52?5:3,Math.PI,2*Math.PI)
      c.stroke()
    }
    c.restore()
    c.strokeStyle = '#dfebecb3'
    c.lineWidth = 2
    c.stroke(box)
    c.stroke(new Path2D('M6 21 L19 7 H281 L294 21'))
    c.fillStyle = '#112c37'
    c.fillRect(2,108,296,7)
    c.fillStyle = '#428a97'
    c.fillRect(2,108,296,2)
  }
  return {step,draw}
}

export function dashboardToy(cabin) {
  const selector = document.getElementById('toy')
  const base = document.createElement('canvas')
  const head = document.createElement('canvas')
  for (const part of [base,head]) {
    Object.assign(part.style,{
      inset:'auto', left:'83%', bottom:'34%', width:'min(14vh,10vw)',
      height:'auto', translate:'-50% 0', filter:'brightness(.84) saturate(.85)'
    })
    cabin.append(part)
  }
  head.style.transformOrigin = '50% 55%'
  let nod=0, tilt=0, nodSpeed=0, tiltSpeed=0
  let lastVertical=0, lastPitch=0, lastRoll=0
  let ship
  selector.value='ship'
  try { selector.value = localStorage.getItem('winter.toy.v2') ?? 'ship' } catch {}
  function choose() {
    const breed = selector.value
    ship = breed === 'ship' ? shipToy(base) : null
    base.hidden = !breed
    head.hidden = !breed || !!ship
    base.style.width = ship ? 'min(24vh,17vw)' : head.style.width
    if (ship) ship.draw()
    else if (breed) {
      paint(base,breed,false)
      paint(head,breed,true)
    }
    nod=tilt=nodSpeed=tiltSpeed=0
    head.style.transform = ''
    selector.blur()
    try { localStorage.setItem('winter.toy.v2',breed) } catch {}
  }
  selector.onchange = choose
  choose()

  function update(ride,dt) {
    // Impulses from the moving mount excite the spring, including on rebound.
    const vertical = ride.verticalSpeed-lastVertical
    const pitch = ride.pitchSpeed-lastPitch
    const roll = ride.rollSpeed-lastRoll
    lastVertical=ride.verticalSpeed
    lastPitch=ride.pitchSpeed
    lastRoll=ride.rollSpeed
    if (ship) return ship.step(ride,dt,vertical)
    if (head.hidden) return
    nodSpeed += 8*vertical - 4*pitch + (ride.pitch*480 - 240*nod - 5.2*nodSpeed)*dt
    tiltSpeed += -3*roll + (ride.roll*420 - 180*tilt - 5*tiltSpeed)*dt
    nod = Math.max(-.55,Math.min(.55,nod+nodSpeed*dt))
    tilt = Math.max(-.42,Math.min(.42,tilt+tiltSpeed*dt))
    head.style.transform = `perspective(28vh) rotateZ(${tilt}rad) rotateX(${nod}rad)`
  }
  update.draw = () => ship?.draw()
  return update
}
