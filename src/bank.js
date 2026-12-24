'use strict';
// All prompts and explanations are original. A stable ID selects a family
// and a parameter variant. No remote language model is used during a round.
const REV='IAL-NP-2';
const SUB=[
 ['数学','Mathematics','math','P1 P2 M1 S1 D1','P3 P4 M2 S2'],
 ['物理','Physics','physics','U1 U2 U3','U4 U5 U6'],
 ['化学','Chemistry','chem','U1 U2 U3','U4 U5 U6'],
 ['会计','Accounting','acc','U1','U2'],
 ['经济','Economics','econ','U1 U2','U3 U4'],
 ['生物','Biology','bio','U1 U2 U3','U4 U5 U6']
];
const titles=[
 ['纯数一','纯数二','力学一','统计一','决策数学','纯数三','纯数四','力学二','统计二'],
 ['力学与材料','波与电学','实验技能 I','进阶力学与场','热学与宇宙','实验技能 II'],
 ['结构与成键','能量与反应','实验技能 I','速率与平衡','过渡元素与有机','实验技能 II'],
 ['会计原理','企业与管理'],['市场运作','宏观经济','企业行为','全球经济'],
 ['分子与运输','细胞与发育','实验技能 I','生态与免疫','能量与调节','实验技能 II']
];
// Preserve 3.0's unit numbers 0–9 and all numeric question IDs. Never derive an
// imported ID from file order, so additions cannot renumber a learner's journal.
let next=10;
const UNITS=[],subjects=SUB.map(([name,en,key,as,a2],subject)=>{
 const initial=as.split(' ');
 return [...initial,...a2.split(' ')].map((code,j)=>{
  const id=subject<5&&j<2?2*subject+j:next++;
  const unit={id,subject,name,en,code,long:titles[subject][j],tag:key+'-'+code,stage:j<initial.length?'AS':'A2',
   syllabus:subject===3?2015:2018,normal:[],advanced:[]};
  if(id<10){
   unit.paper=['WMA','WPH','WCH','WAC','WEC'][subject]+(11+j);
   for(let k=0;k<100;k++)(k<80?unit.normal:unit.advanced).push(id*100+k);
  }
  return UNITS[id]=unit;
 });
});
const ALL=UNITS.map(u=>u.id);
const extras=new Map();
for(const row of require('./ial-extra.json')){
 const unit=UNITS.find(u=>u.tag===row.unit);
 const id='ial:'+row.id;
 if(!unit||extras.has(id))throw Error('Unknown unit or duplicate question: '+id);
 const options=row.options.slice();
 let seed=9;
 for(const c of id)seed=hash(seed^c.charCodeAt(0));
 for(let k=3;k;k--){let i=hash(seed+k)%(k+1);[options[i],options[k]]=[options[k],options[i]]}
 extras.set(id,{...row,id,unit:unit.id,code:row.id,topic:unit.long,revision:REV,advanced:false,options,correct:options.indexOf(row.options[0])});
 unit.normal.push(id);
}
function has(id){return Number.isInteger(id)&&id>=0&&id<1000||extras.has(id)}
function unitOf(id){return Number.isInteger(id)?Math.floor(id/100):extras.get(id)?.unit}
function hash(x){x=Math.imul(x^(x>>>16),0x45d9f3b);x=Math.imul(x^(x>>>16),0x45d9f3b);return (x^(x>>>16))>>>0}
function unique(a){return Array.from(new Set(a))}
function validUnits(a){return Array.isArray(a)&&a.length>0&&a.length<=ALL.length&&a.every(x=>Number.isInteger(x)&&x>=0&&x<ALL.length)&&unique(a).length===a.length}
function clean(a){return validUnits(a)?a.slice():ALL.slice()}
function num(x){return String(Math.round(x*10000)/10000)}
const money=x=>'£'+num(x);
const I=(topic,en,zh,val,why,suffix='',alt=[])=>({topic,en,zh,val,why,suffix,alt});
const T=(topic,en,zh,a,opts,why)=>I(topic,en,zh,a,why,'',opts);
const things=['milk','olive oil','tea','cocoa','wheat','silk','rice','coffee'],thingsZh=['牛奶','橄榄油','茶','可可','小麦','丝绸','大米','咖啡'];
const metalZ=[4,12,20,38,56,26,30,29];
const bank=[
[// Pure Mathematics 1
n=>I('幂运算',`Evaluate 4^(${n}/2).`,`求 4^(${n}/2) 的值。`,2**n,`先取平方根。4^(${n}/2) = 2^${n} = ${2**n}。`,'',[4*n,2**(n-1),2**(n+1)]),
n=>I('一阶导数',`Find dy/dx at x = ${n} for y = 3x² + 2x.`,`y = 3x² + 2x 在 x = ${n} 处的导数是多少？`,6*n+2,`逐项求导得 6x + 2。代入 x = ${n} 得 ${6*n+2}。`,'',[6*n,3*n*n+2*n,3*n+2]),
n=>I('直线斜率',`What is the gradient from (1, 2) to (4, ${3*n+2})?`,`求过 (1, 2) 与 (4, ${3*n+2}) 的直线斜率。`,n,`纵坐标差除以横坐标差，即 ${3*n} ÷ 3 = ${n}。`,'',[3*n,-n,n+1]),
n=>I('二次函数',`Find the larger root of (x − ${n})(x + 3) = 0.`,`求 (x − ${n})(x + 3) = 0 的较大根。`,n,`两因式分别为零，根为 ${n} 和 −3，取较大者。`,'',[-3,-n,n+3]),
n=>I('弧长',`An arc has radius ${2*n} m and angle 1.5 rad. Find its length.`,`圆弧半径 ${2*n} m，圆心角 1.5 弧度。求弧长。`,3*n,`弧长 s = rθ = ${2*n} × 1.5 = ${3*n} m。`,' m',[2*n,6*n,n]),
n=>I('配方',`Find the minimum of y = (x − 3)² − ${n}.`,`求 y = (x − 3)² − ${n} 的最小值。`,-n,`平方项最小是 0。在 x = 3 时，函数值为 −${n}。`,'',[3,n,0]),
n=>I('三角函数',`In a right triangle, the sides opposite and adjacent to θ are ${2*n} and 2. Find tan θ.`,`直角三角形中，θ 的对边为 ${2*n}，邻边为 2。求 tan θ。`,n,`正切为对边除以邻边，${2*n} ÷ 2 = ${n}。`),
n=>I('不等式',`What is the least integer x satisfying 3x > ${3*n}?`,`满足 3x > ${3*n} 的最小整数 x 是多少？`,n+1,`两边除以 3，得 x > ${n}。严格大于，最小整数是 ${n+1}。`,'',[n,n-1,3*n]),
n=>I('不定积分',`What is the coefficient of x³ in an integral of ${3*n}x²?`,`对 ${3*n}x² 求不定积分，x³ 的系数是多少？`,n,`幂次加一再除以新幂次。积分为 ${n}x³ + C。`,'',[3*n,6*n,n+1]),
n=>I('坐标中点',`Find the x-coordinate of the midpoint of (2, 1) and (${2*n}, 5).`,`求 (2, 1) 与 (${2*n}, 5) 的中点横坐标。`,n+1,`横坐标取平均，(2 + ${2*n}) ÷ 2 = ${n+1}。`),
n=>I('切线与截距',`A tangent to y = x² + 5 touches the curve at x = ${n}. Find its y-intercept.`,`曲线 y = x² + 5 在 x = ${n} 处的切线与 y 轴交于何处？求纵截距。`,5-n*n,`切点是 (${n}, ${n*n+5})，斜率为 2x = ${2*n}。由 b = y − mx 得 b = ${n*n+5} − ${2*n*n} = ${5-n*n}。`),
n=>I('直线与距离',`A buoy is at (−1, 1). A pier is at (${3*n-1}, ${4*n+1}). Find their straight-line distance.`,`浮标位于 (−1, 1)，码头位于 (${3*n-1}, ${4*n+1})。求直线距离。`,5*n,`两个方向的差为 ${3*n} 和 ${4*n}。勾股定理给出距离 √(${9*n*n} + ${16*n*n}) = ${5*n}。`),
n=>I('扇形面积',`A sector has radius ${2*n} m and arc length ${3*n} m. Find the area of the sector.`,`扇形半径 ${2*n} m，弧长 ${3*n} m。求面积。`,3*n*n,`由 s = rθ 求出 θ = 1.5。面积是 r²θ/2 = ${3*n*n} m²。`,' m²'),
n=>I('联立方程',`The line y = 2x + 1 intersects y = x² − ${n*n-1} at two points. What is the sum of their y-coordinates?`,`直线 y = 2x + 1 与 y = x² − ${n*n-1} 相交于两点，求两点纵坐标之和。`,6,`整理得 (x − 1)² = ${n*n+1}，两根关于 1 对称，和为 2。代回直线，两纵坐标之和为 2×2 + 2 = 6。`)
],
[// Pure Mathematics 2
n=>I('等差数列',`An arithmetic sequence starts at 5 with common difference 3. Find term ${n+1}.`,`等差数列首项 5，公差 3。求第 ${n+1} 项。`,5+3*n,`第 k 项为 a + (k − 1)d，所以结果为 5 + ${n} × 3 = ${5+3*n}。`),
n=>I('对数',`Evaluate log₂(${2**n}).`,`求 log₂(${2**n})。`,n,`2 的 ${n} 次方是 ${2**n}，因此对数等于 ${n}。`),
n=>I('余式定理',`Find the remainder when x³ + ${n}x + 4 is divided by x − 2.`,`求 x³ + ${n}x + 4 除以 x − 2 的余数。`,12+2*n,`代入除式的零点 2，余数为 8 + ${2*n} + 4 = ${12+2*n}。`),
n=>I('二项式展开',`Find the coefficient of x in (1 + ${n}x)⁵.`,`求 (1 + ${n}x)⁵ 展开式中 x 的系数。`,5*n,`选一个因式取 ${n}x，其余取 1。一共有 5 种选法，得 ${5*n}。`),
n=>I('圆的方程',`What is the radius of (x − 3)² + (y + 2)² = ${n*n}?`,`求圆 (x − 3)² + (y + 2)² = ${n*n} 的半径。`,n,`右侧等于半径的平方，正平方根是 ${n}。`,'',[n*n,n+1,n-1]),
n=>I('无穷等比级数',`A geometric series has first term ${n} and ratio 0.5. Find the sum to infinity.`,`等比级数首项 ${n}，公比 0.5。求无穷和。`,2*n,`公比绝对值小于 1，和为 a/(1 − r) = ${n}/0.5 = ${2*n}。`),
n=>I('定积分',`Integrate 2x from 0 to ${n}.`,`求 2x 从 0 到 ${n} 的定积分。`,n*n,`原函数为 x²。上限代入减下限代入，得到 ${n*n}。`),
n=>I('指数方程',`If 3^(x + 1) = ${3**(n+1)}, find x.`,`若 3^(x + 1) = ${3**(n+1)}，求 x。`,n,`右边等于 3 的 ${n+1} 次方。比较指数得 x + 1 = ${n+1}。`),
n=>I('三角恒等式',`Given tan θ = ${n}, find sin² θ / cos² θ.`,`已知 tan θ = ${n}，求 sin² θ / cos² θ。`,n*n,`原式为 tan² θ，等于 ${n}² = ${n*n}。`),
n=>I('驻点',`At what x does y = x² − ${2*n}x + 1 have a stationary point?`,`y = x² − ${2*n}x + 1 的驻点横坐标是多少？`,n,`令一阶导数 2x − ${2*n} 为 0，可得 x = ${n}。`),
n=>I('区域面积',`Find the area between y = ${2*n}x − x² and the x-axis from 0 to ${2*n}. Give 2 decimal places.`,`求 y = ${2*n}x − x² 与 x 轴在 0 至 ${2*n} 间围成的面积，保留两位小数。`,Number((4*n**3/3).toFixed(2)),`区间内曲线非负。原函数为 ${n}x² − x³/3，代入两端得 4×${n}³/3，约为 ${(4*n**3/3).toFixed(2)}。`),
n=>I('二项式系数',`Find the coefficient of x² in (2 + ${n}x)⁴.`,`求 (2 + ${n}x)⁴ 中 x² 的系数。`,24*n*n,`从四个因式中选两个取 x，共有 6 种组合。系数为 6 × 2² × ${n}² = ${24*n*n}。`),
n=>I('等差总和',`The first row has ${n+3} seats. Each successive row has 2 more. How many seats are in 12 rows?`,`第一排有 ${n+3} 个座位。每排比前一排多 2 个。12 排共多少座位？`,12*(n+14),`末排有 ${n+25} 个座位。首末两排平均 ${n+14} 个，12 排合计 ${12*(n+14)}。`),
n=>I('圆与切线',`The circle x² + y² = ${25*n*n} touches a tangent at (${3*n}, ${4*n}). Find the tangent’s x-intercept to 4 d.p.`,`圆 x² + y² = ${25*n*n} 在 (${3*n}, ${4*n}) 处的切线与 x 轴交点的横坐标是多少？保留四位小数。`,25*n/3,`半径斜率 4/3，切线斜率 −3/4。令 y = 0 得 x = ${3*n} + 4×${4*n}/3 = ${25*n}/3。`,'',[3*n,4*n,5*n])
],
[// Physics 1: mechanics and materials
n=>I('平均速率',`A ferry covers ${12*n} m in 12 s. Find its average speed.`,`渡船 12 秒行驶 ${12*n} 米。求平均速率。`,n,`路程除以时间，${12*n} ÷ 12 = ${n} m/s。`,' m/s'),
n=>I('牛顿第二定律',`A ${n} kg trolley accelerates at 3 m/s². Find the resultant force.`,`质量 ${n} kg 的小车加速度为 3 m/s²。合力是多少？`,3*n,`F = ma = ${n} × 3 = ${3*n} N。`,' N'),
n=>I('动量',`A 4 kg crate moves east at ${n} m/s. Find the magnitude of its momentum.`,`4 kg 的箱子以 ${n} m/s 向东运动。求动量大小。`,4*n,`动量大小 p = mv = 4 × ${n} = ${4*n} kg·m/s。`,' kg·m/s'),
n=>I('能量效率',`A hoist uses 1000 J to do ${100*n} J of useful work. Find its efficiency.`,`起重机消耗 1000 J，做有用功 ${100*n} J。求效率。`,10*n,`效率为有用功除以输入能量，即 ${100*n}/1000 = ${10*n}%。`,'%',[(10*n-10),10*n+10,10*n-5]),
n=>I('力矩',`A 20 N force has a perpendicular distance of ${n} m from a pivot. Find its moment.`,`20 N 的力到支点的垂直力臂为 ${n} m。求力矩大小。`,20*n,`力矩等于力乘垂直力臂，20 × ${n} = ${20*n} N·m。`,' N·m'),
n=>I('弹簧',`A spring obeys Hooke’s law. k = 100 N/m and extension is ${n} cm. Find the force.`,`弹簧符合胡克定律。劲度系数 100 N/m，伸长 ${n} cm。求拉力大小。`,n,`先把厘米换成米。F = kx = 100 × ${n}/100 = ${n} N。`,' N'),
n=>I('功率',`A motor does ${50*n} J of work in 5 s. Find its mean power.`,`电动机 5 秒做功 ${50*n} J。平均功率是多少？`,10*n,`平均功率 P = W/t = ${50*n} ÷ 5 = ${10*n} W。`,' W'),
n=>I('密度',`A block has mass ${3*n} g and volume 3 cm³. Find its density.`,`物体质量 ${3*n} g，体积 3 cm³。求密度。`,n,`ρ = m/V = ${3*n} ÷ 3 = ${n} g/cm³。`,' g/cm³'),
n=>I('加速度',`Speed along a straight line rises from 3 to ${3+2*n} m/s in 2 s. Find the mean acceleration.`,`物体沿直线从 3 m/s 加速到 ${3+2*n} m/s，用时 2 秒。求平均加速度。`,n,`速度变化 ${2*n} m/s，除以 2 秒得 ${n} m/s²。`,' m/s²'),
n=>I('动能',`Find the kinetic energy of a 2 kg parcel moving at ${n} m/s.`,`质量 2 kg 的货物以 ${n} m/s 运动，求动能。`,n*n,`E = mv²/2 = 2 × ${n}²/2 = ${n*n} J。`,' J'),
n=>I('匀加速运动',`A boat moves at ${n} m/s, then accelerates uniformly at 2 m/s² for 6 s. Find the distance travelled in that time.`,`船初速 ${n} m/s，以 2 m/s² 匀加速 6 秒。求这段时间的路程。`,6*n+36,`s = ut + at²/2。初速贡献 ${6*n} m，加速贡献 36 m，共 ${6*n+36} m。`,' m'),
n=>I('应力与应变',`A wire carries ${20*n} N over 2 mm². Its strain is 0.001 in the linear region. Find Young’s modulus in GPa.`,`金属丝截面积 2 mm²，受力 ${20*n} N，在线性区的应变为 0.001。求杨氏模量（GPa）。`,10*n,`应力 = ${20*n} ÷ (2×10⁻⁶) = ${10*n} MPa。再除以应变 0.001，得 ${10*n} GPa。`,' GPa'),
n=>I('动量守恒',`A ${n} kg cart moving at 6 m/s sticks to a stationary ${2*n} kg cart. With no external force, find their final speed.`,`${n} kg 小车以 6 m/s 撞上静止的 ${2*n} kg 小车并粘在一起。外力为零，求共同速率。`,2,`总动量 ${n*6} kg·m/s 守恒，总质量 ${3*n} kg，因此共同速率为 2 m/s。`,' m/s',[3,4,6]),
n=>I('重力势能与功率',`A crane lifts ${10*n} kg by 5 m in 2 s. Efficiency is 50%. With g = 10 N/kg, what is its input power?`,`起重机 2 秒内将 ${10*n} kg 货物提升 5 m，效率 50%。取 g = 10 N/kg，求输入功率。`,500*n,`有用功率为 mgh/t = ${250*n} W。除以 0.5，输入功率为 ${500*n} W。`,' W')
],
[// Physics 2: waves and electricity
n=>I('波速',`Wavelength is 3 m and frequency is ${n} Hz. Find the wave speed.`,`波长 3 m，频率 ${n} Hz。求波速。`,n*3,`v = fλ = ${n} × 3 = ${n*3} m/s。`,' m/s'),
n=>I('欧姆定律',`A 4 Ω resistor carries ${n} A. What is the p.d. across it?`,`4 Ω 电阻中电流为 ${n} A。求两端电势差。`,4*n,`V = IR = ${n} × 4 = ${4*n} V。`,' V'),
n=>I('电荷量',`A current of ${n} A flows for 5 s. How much charge passes?`,`${n} A 的电流持续 5 秒，流过多少电荷？`,n*5,`Q = It = ${n} × 5 = ${5*n} C。`,' C'),
n=>I('电功率',`An ideal 12 V supply delivers ${n} A. Find the power delivered.`,`理想 12 V 电源输出 ${n} A。求输出功率。`,n*12,`P = VI = 12 × ${n} = ${12*n} W。`,' W'),
n=>I('串联',`Two resistors, ${n} Ω and 7 Ω, are connected in series. Find the total resistance.`,`${n} Ω 和 7 Ω 两个电阻串联。求总电阻。`,n+7,`串联电阻相加，${n} + 7 = ${n+7} Ω。`,' Ω'),
n=>I('并联',`Two ${n*2} Ω resistors are in parallel. What is their combined resistance?`,`两个 ${2*n} Ω 电阻并联，求总电阻。`,n,`两个相同电阻并联时等效电阻减半，得 ${n} Ω。`,' Ω',[2*n,4*n,n+1]),
n=>I('频率',`A wave completes ${n*10} cycles in 2 seconds. Find the frequency.`,`波在 2 秒内完成 ${n*10} 次振动，求频率。`,5*n,`单位时间内的振动次数为 ${10*n}/2 = ${5*n} Hz。`,' Hz'),
n=>I('光子能量',`Light has frequency ${n} × 10¹⁴ Hz. If E = a × 10⁻²⁰ J, find a using h = 6.6 × 10⁻³⁴ J s.`,`光频率 ${n} × 10¹⁴ Hz。若 E = a × 10⁻²⁰ J，取 h = 6.6 × 10⁻³⁴ J s，求 a。`,6.6*n,`E = hf，指数相加为 −20，系数是 6.6 × ${n} = ${num(n*6.6)}。`),
n=>I('电阻率',`A uniform wire of resistance 6 Ω is replaced by one of the same material and area but ${n} times as long. Same temperature. Find R.`,`同温下，把 6 Ω 的均匀导线换成同材料、同截面但长度为原来 ${n} 倍的导线。求新电阻。`,6*n,`R = ρL/A。其他条件不变，长度为原来的 ${n} 倍，电阻为 ${6*n} Ω。`,' Ω'),
n=>I('波长',`A 300 m/s wave has frequency ${n*100} Hz. Find its wavelength in cm, to 1 d.p.`,`波速为 300 m/s，频率为 ${n*100} Hz。波长是多少厘米？保留一位小数。`,Number((300/n).toFixed(1)),`波长为 300/${100*n} m，换算得 ${(300/n).toFixed(1)} cm。`,' cm'),
n=>I('分压器',`A ${n} Ω resistor and a ${n*2} Ω resistor are in series across ${3*n} V. Find the p.d. across the larger resistor.`,`${n} Ω 与 ${2*n} Ω 串联接在 ${3*n} V 电源上。求较大电阻的分压。`,2*n,`串联总阻 ${3*n} Ω，电流 1 A，故较大电阻两端电压是 ${2*n} V。`,' V'),
n=>I('内阻',`A cell of emf ${n+8} V has internal resistance 0.5 Ω. It delivers 2 A. What is the power delivered to the external circuit?`,`电源电动势 ${n+8} V，内阻 0.5 Ω，输出 2 A。外电路得到的功率是多少？`,2*(n+7),`内阻分压为 1 V，路端电压 ${n+7} V。外电路功率等于路端电压乘电流，得 ${2*(n+7)} W。`,' W'),
n=>I('驻波',`A string fixed at both ends has length ${n} m. Waves travel at 120 m/s. Find the frequency of the second harmonic.`,`两端固定的弦长 ${n} m，波速 120 m/s，求第二谐波频率。`,120/n,`第二谐波的弦长等于一个波长，故 f = 120/${n} = ${120/n} Hz。`,' Hz'),
n=>I('折射率',`Light passes from air into glass of refractive index 1.5. Its frequency is ${n} × 10¹⁴ Hz. For c = 3 × 10⁸ m/s, find its wavelength in glass to the nearest nm.`,`光从空气进入折射率 1.5 的玻璃。频率 ${n} × 10¹⁴ Hz，取 c = 3 × 10⁸ m/s。求玻璃中波长，四舍五入至整数 nm。`,Math.round(2000/n),`介质中速度为 c/1.5 = 2×10⁸ m/s。频率不变，波长为 2000/${n} nm。`,' nm')
],
[// Chemistry 1: formulas, amounts, structure and bonding
n=>I('质子数',`A neutral atom has ${n+3} electrons. How many protons does it have?`,`中性原子有 ${n+3} 个电子，质子数是多少？`,n+3,`中性原子的正负电荷相抵，质子数与电子数相等，均为 ${n+3}。`),
n=>I('中子数',`An isotope has atomic number ${n+2} and mass number ${2*n+5}. How many neutrons?`,`某同位素原子序数 ${n+2}、质量数 ${2*n+5}。中子数是多少？`,n+3,`中子数 = 质量数 − 原子序数 = ${2*n+5} − ${n+2} = ${n+3}。`,'',[n+2,2*n+5,n+4]),
n=>I('离子电子数',`How many electrons are in a 2+ ion of atomic number ${metalZ[n-2]}?`,`原子序数为 ${metalZ[n-2]} 的二价阳离子有多少电子？`,metalZ[n-2]-2,`二价阳离子比中性原子少两个电子。${metalZ[n-2]} − 2 = ${metalZ[n-2]-2}。`,'',[metalZ[n-2],metalZ[n-2]+2,metalZ[n-2]-1]),
n=>I('物质的量',`How many moles of water are in ${18*n} g? Molar mass = 18 g/mol.`,`${18*n} g 水为多少摩尔？摩尔质量 18 g/mol。`,n,`n = m/M = ${18*n} ÷ 18 = ${n} mol。`,' mol'),
n=>I('溶液浓度',`A solution contains ${n} mol in 2 dm³. Find its concentration.`,`总体积为 2 dm³ 的溶液含 ${n} mol 溶质。求物质的量浓度。`,n/2,`c = n/V = ${n}/2 = ${n/2} mol/dm³。`,' mol/dm³'),
n=>I('烷烃通式',`How many H atoms are in an open-chain alkane with ${n} C atoms?`,`含 ${n} 个碳原子的链状烷烃有几个氢原子？`,2*n+2,`链状烷烃通式 CₙH₂ₙ₊₂，氢原子数是 2 × ${n} + 2 = ${2*n+2}。`,'',[2*n,2*n-2,n]),
n=>I('烯烃通式',`A hydrocarbon has ${n} carbons, no rings and one double bond only. How many H atoms?`,`某烃有 ${n} 个碳原子，无环且只含一个双键，无其他不饱和键。氢原子数是多少？`,2*n,`链状单烯烃通式 CₙH₂ₙ，氢原子数为 ${2*n}。`,'',[2*n+2,2*n-2,n]),
n=>I('摩尔质量',`Find the molar mass of an alkane with ${n} carbons. Use C = 12 and H = 1. Assume no rings.`,`无环烷烃有 ${n} 个碳。取 C = 12，H = 1，求摩尔质量。`,14*n+2,`CₙH₂ₙ₊₂ 的摩尔质量为 12n + 2n + 2 = ${14*n+2} g/mol。`,' g/mol'),
n=>I('百分产率',`Theoretical yield is 50 g. Actual yield is ${5*n} g. Find percentage yield.`,`理论产量为 50 g，实际产量为 ${5*n} g。百分产率为多少？`,10*n,`实际产量除以理论产量再乘 100%，得到 ${10*n}%。`,'%',[(n-1)*10,n*5,(n+1)*10]),
n=>I('电子结构',`An atom has 10 inner electrons and ${n+9} electrons in total. How many outer electrons?`,`某原子共 ${n+9} 个电子，内层电子共 10 个。最外层有几个电子？`,n-1,`减去所有内层电子，${n+9} − 10 = ${n-1}。`,'',[n,n+1,10]),
n=>I('同位素丰度',`An element has just two isotopes, masses 20 and 22. The lighter isotope has ${10*n}% abundance. Calculate the relative atomic mass.`,`某元素只有质量为 20 和 22 的两种同位素。轻同位素占 ${10*n}%，求相对原子质量。`,22-.2*n,`按丰度加权。20×${10*n}% + 22×${100-10*n}% = ${num(22-.2*n)}。`,'',[20+.2*n,21.8,20.2,22]),
n=>I('物质的量与体积',`Dissolve ${4*n} g of a solute with molar mass 40 g/mol to make 250 cm³ of solution. Find its molar concentration.`,`将 ${4*n} g 摩尔质量为 40 g/mol 的溶质配成 250 cm³ 溶液。求物质的量浓度。`,n*.4,`溶质为 ${n/10} mol，溶液体积为 0.25 dm³。相除得 ${num(n*.4)} mol/dm³。`,' mol/dm³'),
n=>I('最简式与分子式',`A hydrocarbon has empirical formula CH₂ and molar mass ${14*n} g/mol. Use C = 12 and H = 1. How many H atoms are in a molecule?`,`某烃最简式 CH₂，摩尔质量 ${14*n} g/mol。取 C = 12，H = 1，求每个分子中氢原子个数。`,2*n,`最简式的相对式量为 14，分子式是最简式的 ${n} 倍，所以有 ${2*n} 个氢原子。`),
n=>I('限量反应物',`In 2A + 3B → C, ${2*n+2} mol of A and ${3*n} mol of B are available. What is the maximum amount of C?`,`按 2A + 3B → C 反应。现有 A ${2*n+2} mol、B ${3*n} mol，最多能得到多少 C？`,n,`A 可生成 ${n+1} mol C，B 只够生成 ${n} mol C。因此 B 限量，取较小值。`,' mol')
],
[// Chemistry 2: energetics, group chemistry, rates and organic molecules
n=>I('放热反应',`A reaction releases ${25*n} kJ per mole. What is its enthalpy change per mole?`,`反应每摩尔放热 ${25*n} kJ。摩尔焓变为多少？`,-25*n,`放热时体系焓降低，ΔH 为负，故是 −${25*n} kJ/mol。`,' kJ/mol',[25*n,-5*n,5*n]),
n=>I('量热',`How much heat raises 100 g of water by ${n} K? Use c = 4.2 J/(g K).`,`将 100 g 水升温 ${n} K，需多少热量？比热容为 4.2 J/(g K)。`,420*n,`q = mcΔT = 100 × 4.2 × ${n} = ${420*n} J。`,' J'),
n=>I('平均反应速率',`${5*n} cm³ of gas forms in 5 s. Find the mean rate of gas production.`,`5 秒生成 ${5*n} cm³ 气体。求平均气体生成速率。`,n,`气体体积变化除以时间，${5*n}/5 = ${n} cm³/s。`,' cm³/s'),
n=>I('键焓估算',`Breaking bonds needs ${300+10*n} kJ and forming bonds releases 300 kJ. Find ΔH for this change.`,`断键吸收 ${300+10*n} kJ，成键释放 300 kJ。求本次变化的 ΔH。`,10*n,`焓变 = 断键吸热 − 成键放热 = ${10*n} kJ。`,' kJ',[-10*n,600+10*n,300]),
n=>I('卤素',`How many moles of chlorine atoms are in ${n} mol of Cl₂?`,`${n} mol 的 Cl₂ 中含有多少摩尔氯原子？`,2*n,`氯分子是双原子分子，所以 1 mol Cl₂ 含有 2 mol Cl 原子。`,' mol'),
n=>I('第二族化合物',`How many moles of OH⁻ ions are present in ${n} mol of Mg(OH)₂ formula units?`,`${n} mol Mg(OH)₂ 化学式单位中含多少摩尔氢氧根离子？`,n*2,`每个 Mg(OH)₂ 式量单位对应两个氢氧根，故有 ${n*2} mol。`,' mol'),
n=>I('醇的结构',`How many H atoms are in a saturated open-chain monohydric alcohol with ${n} carbons?`,`含 ${n} 个碳的饱和一元链状醇有几个氢原子？`,2*n+2,`通式 CₙH₂ₙ₊₁OH，羟基的氢也要计入，共 ${2*n+2} 个。`),
n=>I('卤代烷',`How many hydrogen atoms are in a straight-chain monochloroalkane with ${n} carbons?`,`直链一氯代烷有 ${n} 个碳原子，含几个氢原子？`,2*n+1,`将对应烷烃的一个氢换成氯。氢原子数是 2n + 1 = ${2*n+1}。`),
n=>I('逆反应焓变',`For A → B, ΔH = +${40*n} kJ/mol. What is ΔH for B → A?`,`A → B 的 ΔH 为 +${40*n} kJ/mol。逆反应 B → A 的 ΔH 是多少？`,-40*n,`反应方向颠倒，焓变大小相同而符号相反，为 −${40*n} kJ/mol。`,' kJ/mol',[40*n,-80*n,20*n]),
n=>I('活化能',`Energy levels are 40 kJ/mol for reactants and ${40+5*n} kJ/mol at the peak. Find forward activation energy.`,`反应物能级 40 kJ/mol，峰值能级 ${40+5*n} kJ/mol。正反应活化能为多少？`,5*n,`从反应物到最高点的能量差就是活化能，得到 ${5*n} kJ/mol。`,' kJ/mol'),
n=>I('赫斯定律',`For A → B, ΔH = −${50*n} kJ/mol. For A → C, ΔH = −${50*n+15*n} kJ/mol. What is ΔH for B → C?`,`A → B 的焓变为 −${50*n} kJ/mol，A → C 的焓变为 −${65*n} kJ/mol。求 B → C 的焓变。`,-15*n,`沿 B → A → C 相加。先逆转第一步，故 ΔH = ${50*n} − ${65*n} = −${15*n} kJ/mol。`,' kJ/mol'),
n=>I('摩尔焓变',`A reaction of 0.2 mol heats 200 g of solution by ${n} K. Assume no heat loss and c = 4.2 J/(g K). Find ΔH per mole of reactant.`,`0.2 mol 反应物使 200 g 溶液升温 ${n} K。忽略散热，取 c = 4.2 J/(g K)，求摩尔焓变。`,-4.2*n,`溶液吸热 ${840*n} J。反应焓为负，换算 kJ 并除以 0.2 mol，得 ${num(-4.2*n)} kJ/mol。`,' kJ/mol'),
n=>I('碳酸盐计量',`In MCO₃ → MO + CO₂, the mass lost as CO₂ is ${44*n} g. How many moles of carbonate decomposed? M(CO₂) = 44 g/mol.`,`在 MCO₃ → MO + CO₂ 中，释放的 CO₂ 质量为 ${44*n} g。已知其摩尔质量 44 g/mol，求分解的碳酸盐物质的量。`,n,`二氧化碳为 ${44*n}/44 = ${n} mol。系数之比是 1∶1，故消耗同物质的量的碳酸盐。`,' mol'),
n=>I('活化能与反应热',`An exothermic reaction has forward activation energy ${15*n} kJ/mol and ΔH = −40 kJ/mol. Find its reverse activation energy.`,`放热反应正反应活化能为 ${15*n} kJ/mol，ΔH = −40 kJ/mol。求逆反应活化能。`,15*n+40,`产物比反应物低 40 kJ/mol，到峰顶的能垒更高。逆反应活化能为 ${15*n} + 40 = ${15*n+40} kJ/mol。`,' kJ/mol')
],
[// Accounting 1
n=>I('会计恒等式',`A harbour business owns assets of £${n*100+150} and owes £150. Find the owner’s capital in £.`,`港口企业资产为 £${100*n+150}，负债 £150。求业主资本（英镑）。`,n*100,`业主资本 = 资产 − 负债，所以为 £${100*n+150} − £150 = £${n*100}。`),
n=>I('销售毛利',`Sales are £${500+n*60}. Cost of sales is £500. Find gross profit in £.`,`销售额 £${500+60*n}，销售成本 £500。求毛利（英镑）。`,60*n,`毛利 = 净销售额 − 销售成本 = £${60*n}。`),
n=>I('期末存货',`Opening inventory £80, purchases £${50*n}, closing inventory £60. Find cost of sales in £.`,`期初存货 £80，购货 £${50*n}，期末存货 £60。求销售成本（英镑）。`,50*n+20,`销售成本 = 期初存货 + 购货 − 期末存货 = 80 + ${50*n} − 60 = £${50*n+20}。`),
n=>I('直线法折旧',`Equipment costs £${500*n}. No residual value. Straight-line life is 5 years. Find annual depreciation in £.`,`设备成本 £${500*n}，残值为零，按 5 年直线法计提。每年折旧多少英镑？`,100*n,`年折旧 = (原值 − 残值)/使用年限 = ${500*n}/5 = £${100*n}。`),
n=>I('营运资本',`Current assets are £${100*n+80} and current liabilities £80. Find working capital in £.`,`流动资产 £${100*n+80}，流动负债 £80。营运资本为多少英镑？`,100*n,`营运资本 = 流动资产 − 流动负债 = £${100*n}。`),
n=>I('流动比率',`Current assets are £${90*n} and current liabilities £90. Find the current ratio, as x:1. What is x?`,`流动资产 £${90*n}，流动负债 £90。流动比率为 x∶1，求 x。`,n,`流动资产除以流动负债，${90*n}/90 = ${n}。`),
n=>I('加成率',`An item costs £100 and sells for £${100+5*n}. What is the mark-up on cost?`,`成本 £100，售价 £${100+5*n}。按成本计算的加成率是多少？`,5*n,`加成率分母为成本，(${100+5*n} − 100)/100 = ${5*n}%。`,'%'),
n=>I('应收款',`A customer owes £${n*75+40} and pays £40. What is the remaining receivable in £?`,`顾客欠款 £${n*75+40}，偿还 £40。还剩多少英镑应收款？`,75*n,`收款使应收账款减少，余额为 £${75*n}。`),
n=>I('净利润',`Gross profit is £${400+80*n}. Operating expenses total £400. No other items. Find profit for the year in £.`,`毛利 £${400+80*n}，经营费用 £400，无其他项目。求本年利润（英镑）。`,80*n,`本年利润等于毛利减去经营费用，结果为 £${80*n}。`),
n=>I('权责发生制',`Rent of £${120*n} is paid for the year and £60 remains owing. No opening balance. Find this year’s rent expense in £.`,`本年已付租金 £${120*n}，仍欠 £60，无期初余额。本年租金费用是多少英镑？`,120*n+60,`欠付部分也归属本年，租金费用 = ${120*n} + 60 = £${120*n+60}。`),
n=>I('期末资本',`Opening capital is £2000. Profit is £${300*n}. The owner injects £200 and withdraws £150. Find closing capital in £.`,`期初资本 £2000，本期利润 £${300*n}，业主追加 £200 并提取 £150。求期末资本（英镑）。`,2050+300*n,`期末资本 = 期初资本 + 利润 + 新投入 − 提款 = £${2050+300*n}。`),
n=>I('余额递减折旧',`A vessel costs £${1000*n}. It depreciates by 20% per year on a reducing balance basis. Find its carrying amount after two years in £.`,`船舶成本 £${1000*n}，每年采用 20% 余额递减法折旧。两年后账面价值多少英镑？`,640*n,`每年按年初账面金额的 80% 留存，两年后为 £${n*1000} × 0.8² = £${640*n}。`),
n=>I('毛利率',`Sales are £2000, returns inwards £200 and cost of sales £${1800-90*n}. Calculate gross profit as a percentage of net sales.`,`销售额 £2000，销售退回 £200，销售成本 £${1800-90*n}。按净销售额求毛利率。`,5*n,`净销售额为 £1800，毛利为 £${90*n}。毛利率是 ${90*n}/1800 = ${5*n}%。`,'%'),
n=>I('预付款调整',`Insurance paid during the year is £${500*n}. Opening prepayment is £50 and closing prepayment £200. No accruals. Find the expense in £.`,`本年付保险费 £${500*n}，期初预付 £50，期末预付 £200，无应计未付。求当期费用（英镑）。`,500*n-150,`期初预付本年耗用，期末预付留待以后。本年费用 = ${500*n} + 50 − 200 = £${500*n-150}。`)
],
[// Accounting 2
n=>I('单位贡献',`A trader sells one crate for £${20+n*4}. Variable cost is £20. Find contribution per crate in £.`,`每箱售价 £${20+4*n}，单位变动成本 £20。单位贡献是多少英镑？`,4*n,`单位贡献 = 单价 − 单位变动成本 = £${4*n}。`),
n=>I('盈亏平衡',`Fixed costs are £${200*n} and unit contribution is £200. How many deliveries break even?`,`固定成本 £${200*n}，每批贡献 £200。多少批可以保本？`,n,`盈亏平衡批数为固定成本除以单位贡献，等于 ${n} 批。`),
n=>I('安全边际',`Actual sales are ${n*20+50} units. Break-even output is 50 units. Find the margin of safety in units.`,`实际销量 ${20*n+50} 件，保本销量 50 件。安全边际是多少件？`,20*n,`安全边际 = 实际销量 − 保本销量 = ${20*n} 件。`),
n=>I('股本',`A company issues ${1000*n} ordinary shares with £0.50 nominal value. Find the increase in share capital in £.`,`公司发行 ${1000*n} 股面值 £0.50 的普通股。股本增加多少英镑？`,500*n,`股本按面值确认，${1000*n} × £0.50 = £${500*n}。`),
n=>I('投资回收期',`A machine costs £${n*1000} and generates net cash of £1000 each year evenly. Find payback in years.`,`设备成本 £${n*1000}，每年均匀产生 £1000 净现金流。回收期是多少年？`,n,`年净流入相等，回收期为投资额除以年净现金流，即 ${n} 年。`,' years'),
n=>I('股份溢价',`Shares with £1 nominal value are issued at £1.50 each. Find share premium in £ on ${200*n} shares.`,`发行 ${200*n} 股，每股面值 £1、发行价 £1.50。股本溢价多少英镑？`,100*n,`溢价为每股 £0.50，乘 ${n*200} 股，得到 £${100*n}。`),
n=>I('股利',`Dividend is ${n} pence per share on 1000 shares. What is the total in £?`,`每股股利 ${n} 便士，共 1000 股。总股利是多少英镑？`,n*10,`总计 ${n*1000} 便士，除以 100 换成 £${n*10}。`),
n=>I('现金预算',`Opening cash £300, receipts £${n*100}, payments £150. Find closing cash in £.`,`期初现金 £300，收款 £${100*n}，付款 £150。期末现金多少英镑？`,150+n*100,`期末现金 = 300 + ${100*n} − 150 = £${150+100*n}。`),
n=>I('间接成本吸收率',`Budgeted overhead is £${1000*n} for 1000 machine hours. Find the overhead absorption rate in £ per machine hour.`,`预算制造费用 £${1000*n}，机器工时 1000 小时。每机器小时应分配多少英镑？`,n,`以机器工时为分配基础，预算费用除以预算工时为 £${n}/小时。`),
n=>I('利息',`A company has £${n*1000} of 5% debentures outstanding all year. Calculate annual interest in £.`,`全年有票面金额 £${n*1000} 的 5% 公司债券。年利息多少英镑？`,50*n,`年利息 = 债券面值 × 利率 = £${n*1000} × 5% = £${50*n}。`),
n=>I('目标利润',`A port charges £300 per shipment. Variable cost is £100, fixed costs £1200. How many shipments earn a profit of £${200*n}?`,`每批货收费 £300，变动成本 £100，固定成本 £1200。要获得 £${200*n} 利润需送几批？`,6+n,`单位贡献 £200。目标批数 = (1200 + ${n*200})/200 = ${6+n}。`),
n=>I('预算与利润',`A firm sells ${n*100} units for £16 each. Variable cost is £9 per unit and total fixed costs £800. Find profit in £.`,`企业销售 ${100*n} 件，每件 £16，单位变动成本 £9，固定成本 £800。求利润（英镑）。`,700*n-800,`单位贡献 £7，总贡献 £${700*n}，扣除固定成本后为 £${700*n-800}。`),
n=>I('净现值',`Invest £1000 now. A single inflow of £${1500+100*n} in one year has a discount factor of 0.90. No other flows. Find NPV in £.`,`现投入 £1000，一年后唯一流入 £${1500+100*n}，折现因子 0.90。净现值是多少英镑？`,350+90*n,`将流入乘以 0.90，现值为 £${1350+90*n}，再减投入得 £${350+90*n}。`),
n=>I('限制因素',`Each crate uses 3 labour hours. Its price is £${18+3*n} and its variable cost £18. With labour as the limiting factor, find contribution per labour hour in £.`,`每箱需要 3 工时，售价 £${18+3*n}、变动成本 £18。若工时是限制因素，每工时的贡献为多少英镑？`,n,`单位贡献为 £${3*n}，再除以每箱用时 3，得到每工时 £${n}。`)
],
[// Economics 1
n=>I('机会成本',`Producing 3 extra boats costs ${3*n} crates of ${things[n-2]}. What is the opportunity cost per boat in crates?`,`增产 3 艘船需放弃 ${3*n} 箱${thingsZh[n-2]}。每艘船的机会成本是多少箱？`,n,`放弃的产量除以新增船数，${3*n}/3 = ${n} 箱。`),
n=>I('需求价格弹性',`Price rises 10% and quantity demanded falls ${5*n}%. Calculate signed PED.`,`价格上涨 10%，需求量减少 ${5*n}%。求带符号的需求价格弹性。`,-n/2,`PED = 需求量变动百分比 / 价格变动百分比 = −${5*n}/10 = ${-n/2}。`,'',[n/2,-n,n]),
n=>I('供给价格弹性',`Price rises 5% and quantity supplied rises ${5*n}%. Find PES.`,`价格上涨 5%，供给量上升 ${5*n}%。求供给价格弹性。`,n,`供给量变动百分比除以价格变动百分比，${5*n}/5 = ${n}。`),
n=>I('收入弹性',`Income rises 10% and demand for ${things[n-2]} rises ${2*n}%. Calculate YED.`,`收入上升 10%，${thingsZh[n-2]}需求增长 ${2*n}%。求需求收入弹性。`,n/5,`YED = ${2*n}% / 10% = ${num(n/5)}。正值表示正常品。`),
n=>I('超额需求',`At £4, buyers want ${100+10*n} units and firms supply 100. How large is the shortage in units?`,`价格为 £4 时，需求量为 ${100+10*n}，供给量为 100。短缺量是多少？`,10*n,`短缺量 = 需求量 − 供给量 = ${10*n}。`),
n=>T('需求变动',`More buyers enter the market for ${things[n-2]}. With supply unchanged, which curve shifts right?`,`更多消费者进入${thingsZh[n-2]}市场，供给不变。哪条曲线右移？`,'Demand',['Supply','Both','Neither'],'买家增加意味着相同价格下市场需求提高，需求曲线向右移动。'),
n=>T('供给变动',`A fall in production costs shifts supply of ${things[n-2]} right. With ordinary downward demand unchanged, what happens to the equilibrium price?`,`生产成本下降使${thingsZh[n-2]}供给右移。需求曲线向下倾斜且不变，均衡价格如何变化？`,'Falls',['Rises','No change','Doubles'],'供给增加，在原价格出现过剩。厂商降价，均衡价格下降。'),
n=>I('消费者剩余',`A buyer would pay £${20+2*n} for one box of ${things[n-2]} but pays £20. Find consumer surplus in £.`,`买家愿为一箱${thingsZh[n-2]}支付 £${20+2*n}，实际付 £20。消费者剩余多少英镑？`,2*n,`支付意愿减去实际支付，得到 £${2*n}。`),
n=>I('外部成本',`Marginal private cost is £10. Marginal external cost is £${n}. Find marginal social cost in £.`,`边际私人成本 £10，边际外部成本 £${n}。边际社会成本是多少英镑？`,10+n,`边际社会成本是私人成本与外部成本之和，10 + ${n} = £${10+n}。`),
n=>I('交叉弹性',`The price of X rises 4% and demand for Y falls ${2*n}%. Find the cross elasticity of demand for Y with respect to X.`,`X 的价格上升 4%，Y 的需求下降 ${2*n}%。求 Y 对 X 价格的需求交叉弹性。`,-n/2,`交叉弹性 = −${2*n}% / 4% = ${-n/2}。负值表示互补品。`,'',[n/2,n,-n]),
n=>I('市场均衡',`Demand is Qd = ${60+5*n} − 3P and supply is Qs = 10 + 2P. Find the equilibrium price in £.`,`需求为 Qd = ${60+5*n} − 3P，供给为 Qs = 10 + 2P。求均衡价格（英镑）。`,10+n,`令 Qd = Qs，可得 5P = ${50+5*n}，因此 P = ${10+n}。`),
n=>I('总收益',`The price of a bag rises from £10 to £12. Quantity sold falls from 100 to ${90+n} bags. By how many pounds does total revenue rise?`,`每袋价格从 £10 涨至 £12，销量从 100 袋降至 ${90+n} 袋。总收益增加多少英镑？`,80+12*n,`新收益为 12 × ${90+n} = £${1080+12*n}。原收益为 £1000，增量为 £${80+12*n}。`),
n=>I('间接税',`After a specific tax of £${2*n}, the buyer price rises from £10 to £${10+n}. How much of the tax per item is borne by producers, in £?`,`每单位征收 £${n*2} 从量税后，消费者支付价格从 £10 涨至 £${10+n}。生产者每件承担多少英镑？`,n,`消费者负担 £${n}，从税额 £${2*n} 中扣除，生产者每件负担 £${n}。`),
n=>I('生产者剩余',`A linear supply curve meets the price axis at £2. Market price is £${2+2*n}, and 100 units sell. Find producer surplus in £.`,`线性供给曲线与价格轴交于 £2，市场价 £${2+2*n}，销量 100。求生产者剩余（英镑）。`,100*n,`价格线与供给曲线围成三角形。面积 = 0.5 × 100 × ${2*n} = £${100*n}。`)
],
[// Economics 2
n=>I('通胀率',`CPI rises from 100 to ${100+n} in one year. Find annual inflation.`,`CPI 一年内从 100 升至 ${100+n}。年通胀率是多少？`,n,`指数变动除以期初指数，${n}/100 × 100% = ${n}%。`,'%'),
n=>I('经济增长率',`Real GDP rises from 200 to ${200+2*n} billion. Calculate the percentage growth rate.`,`实际 GDP 从 200 增至 ${200+2*n} 十亿。求经济增长率。`,n,`实际产出增加 ${2*n}，除以起点 200，增长 ${n}%。`,'%'),
n=>I('失业率',`A labour force of 1000 includes ${10*n} unemployed workers. Find the unemployment rate.`,`劳动力 1000 人，其中失业 ${10*n} 人。求失业率。`,n,`失业率分母为劳动力总数，${10*n}/1000 = ${n}%。`,'%'),
n=>I('净出口',`Exports are £${50+5*n}bn and imports are £50bn. Find net exports in £bn.`,`出口为 ${50+5*n} 十亿英镑，进口 50 十亿英镑。净出口为多少十亿英镑？`,5*n,`净出口为 X − M，即 ${50+5*n} − 50 = ${5*n}。`),
n=>I('简单乘数',`The marginal propensity to withdraw is ${5*n}%. What is the simple multiplier? Give 2 decimal places.`,`边际漏出倾向为 ${5*n}%。简单乘数是多少？保留两位小数。`,Number((20/n).toFixed(2)),`乘数为边际漏出倾向的倒数，1/${num(.05*n)} ≈ ${(20/n).toFixed(2)}。`),
n=>I('财政收支',`Government spending is £${300+n*5}bn and revenue £300bn. Find the budget deficit in £bn.`,`政府支出 ${300+5*n} 十亿英镑，收入 300 十亿英镑。赤字为多少十亿英镑？`,5*n,`赤字为支出减去收入，得到 ${5*n} 十亿英镑。`),
n=>I('总需求',`In £bn, C = ${100+n*10}, I = 20, G = 30 and net exports = 0. Find AD in £bn.`,`以十亿英镑计，消费 ${100+n*10}，投资 20，政府支出 30，净出口 0。求总需求。`,150+n*10,`AD = C + I + G + (X − M) = ${100+n*10} + 20 + 30 = ${150+n*10}。`),
n=>I('人均产出',`GDP is $${2*n}bn and population is 2 million. Find GDP per capita in $.`,`GDP 为 ${n*2} 十亿美元，人口 200 万。人均 GDP 为多少美元？`,n*1000,`1 十亿为 1000 百万，${2*n} × 1000 ÷ 2 = ${n*1000} 美元。`),
n=>T('财政政策',`The government adds £${n}bn to its purchases, with tax rates unchanged. Which policy is this?`,`政府追加 ${n} 十亿英镑采购，税率不变。属于哪类政策？`,'Fiscal expansion',['Fiscal tightening','Monetary easing','Monetary tightening'],'政府支出上升属于扩张性财政政策，直接增加总需求中的 G。'),
n=>I('产出缺口',`Potential GDP is £500bn and actual GDP is £${500-n*10}bn. Find the size of the negative output gap in £bn.`,`潜在 GDP 为 500 十亿英镑，实际为 ${500-n*10} 十亿英镑。负产出缺口的绝对值是多少十亿英镑？`,10*n,`缺口大小 = 潜在产出 − 实际产出 = ${n*10} 十亿英镑。`),
n=>I('实际 GDP',`Nominal GDP is £${125*n}bn. The GDP deflator is 125 with base 100. Find real GDP in £bn at base-year prices.`,`名义 GDP 为 ${125*n} 十亿英镑。GDP 平减指数为 125，基期为 100。实际 GDP 为多少十亿英镑？`,100*n,`实际 GDP = 名义 GDP ÷ 125 × 100 = ${100*n} 十亿英镑。`),
n=>I('乘数效应',`In a simple circular flow, marginal propensities to save, tax and import are 0.1, 0.1 and 0.05. Find the rise in GDP in £bn from a £${n}bn injection.`,`简单循环流量模型中，边际储蓄、税收与进口倾向分别是 0.1、0.1、0.05。注入 ${n} 十亿英镑，GDP 增加多少十亿英镑？`,4*n,`总边际漏出倾向为 0.25，乘数为 4。注入乘以乘数得 ${4*n} 十亿英镑。`),
n=>I('劳动力变化',`A country has ${900*n} employed and ${100*n} unemployed people. Then ${50*n} unemployed people find jobs. No one joins or leaves the labour force. Find the new unemployment rate.`,`原有就业 ${900*n} 人，失业 ${100*n} 人。其中 ${50*n} 人找到工作。劳动力总数不变，新失业率是多少？`,5,`劳动力仍为 ${1000*n} 人，剩余失业 ${50*n} 人。二者相除得 5%。`,'%',[10,15,2.5]),
n=>I('经常账户',`In £bn, goods exports = ${50+n}, goods imports = 60, net services = +8, net primary income = +4 and net secondary income = −1. Find the current account balance in £bn.`,`以十亿英镑计，货物出口 ${50+n}、货物进口 60、服务净额 +8、初次收入净额 +4、二次收入净额 −1。求经常账户余额。`,n+1,`经常账户余额为 ${50+n} − 60 + 8 + 4 − 1 = ${1+n} 十亿英镑。`)
]];
function get(id){
 if(extras.has(id))return extras.get(id);
 if(!Number.isInteger(id)||id<0||id>=1000)throw Error('Invalid question ID');
 const unit=Math.floor(id/100),j=id%100,advanced=j>=80;
 const family=advanced?10+Math.floor((j-80)/5):Math.floor(j/8),v=advanced?(j-80)%5:j%8;
 const item=bank[unit][family](v+2),a=item.val;
 const digits=item.en.match(/(\d) (?:d\.p\.|decimal places)/);
 const fmt=x=>(typeof x==='number'?digits?x.toFixed(+digits[1]):num(x):x)+item.suffix;
 const opts=[a,...item.alt];
 if(typeof a==='number'){
  const step=10**Math.floor(Math.log10(Math.max(.1,Math.abs(a))))*(Math.abs(a)>=10?.2:Math.abs(a)<1?.5:1);
  const dir=id%2?1:-1;
  for(const k of [1,-1,2,-2,3,-3,4,5])if(a<0||a+dir*k*step>=0)opts.push(a+dir*k*step);
 }
 const o=unique(opts.map(fmt)).slice(0,4);
 for(let k=3;k;k--){const i=hash(id*17+369*k+923)%(k+1);[o[i],o[k]]=[o[k],o[i]]}
 const contentCode=UNITS[unit].paper+'-'+('00'+(j+1)).slice(-3);
 return {id,unit,family,advanced,code:contentCode,revision:REV,syllabus:UNITS[unit].syllabus,topic:item.topic,en:item.en,zh:item.zh,why:item.why,options:o,correct:o.indexOf(fmt(a))};
}
function draw(units,seed,advanced,used=[]){
 const eligible=clean(units).map(id=>UNITS[id]).filter(u=>u.normal.length);
 const recent=used.slice(-48).filter(has);
 const mode=advanced&&eligible.some(u=>u.advanced.length)?'advanced':'normal';
 const unitsWithData=eligible.filter(u=>u[mode].length);
 if(!unitsWithData.length)throw Error('Empty question pool');
 // Rotate through the selected units and the original question families before
 // repeating. A small pool repeats its least recent item once exhausted.
 const last=new Map(),topics=new Set(),seen=new Map();
 recent.forEach((id,index)=>{
  last.set(id,index);seen.set(unitOf(id),index);
  if(typeof id==='number')topics.add(id-id%100%8);
 });
 const earliest=Math.min(...unitsWithData.map(u=>seen.get(u.id)??-1));
 const fresh=unitsWithData.filter(u=>(seen.get(u.id)??-1)===earliest);
 const u=fresh[hash(seed^0xa61b1)%fresh.length],choices=u[mode],start=hash(seed^0xb240dd)%choices.length;
 let best,lowest=Infinity;
 for(let j=0;j<choices.length;j++){
  const id=choices[(start+j)%choices.length];
  if(!last.has(id)&&!(mode==='normal'&&typeof id==='number'&&topics.has(id-id%100%8)))return id;
  const score=last.get(id)??-1;
  if(score<lowest){best=id;lowest=score}
 }
 return best;
}
function extend(ids,units,seed,used=[]){
 ids.push(draw(units,hash(seed+723*ids.length),false,used.concat(ids.slice(-48))));
}
function queue(units,seed,used=[]){
 const ids=[];
 for(let i=0;i<4;i++)extend(ids,units,seed,used);
 return ids;
}
function validAnswer(id,choice){return Number.isInteger(choice)&&choice>=0&&choice<4&&get(id).correct===choice}
module.exports={REV,SUB,UNITS,subjects,unitOf,has,extend,ALL,hash,get,draw,queue,validUnits,clean,validAnswer};
