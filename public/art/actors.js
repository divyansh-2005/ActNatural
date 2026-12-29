const ink='#152445',dark='#0d1832',cream='#fff0ce',gold='#ffb337',metal='#64869c',teal='#16c5b7';
const sid=[-1,1];
export function actor(s,parent,type,hero=false) {
  const B=s.box.bind(s),O=s.oval.bind(s),C=s.cyl.bind(s),R=s.ring.bind(s),G=s.group.bind(s);
  const root=G(parent),body=G(root),outfit=G(body);
  const legs=[],eyes=[];
  const smooth=hero?3:1;
  let y=1.38,z=.06,scale=1,tall=2.1;
  const guard=type==='guard';
  if(type==='chair'){
    // Five wheeled steel base, quilted seat and tall upholstered backrest
    C(outfit,ink,0,.4,0,.112,.44);
    C(outfit,metal,0,.6,0,.086,.25);
    for(let i=0;i<5;i++){
      const ray=G(outfit);ray.rotation.y=i*2*Math.PI/5;
      B(ray,ink,0,.245,.31,.095,.1,.57,.035).rotation.x=.17;
      for(const a of sid)C(ray,dark,a*.05,.115,.555,.108,.073).rotation.z=Math.PI/2;
      C(ray,metal,0,.115,.555,.048,.19).rotation.z=Math.PI/2;
    }
    B(outfit,ink,0,.68,0,1.08,.22,1.02,.1,smooth);
    B(outfit,'#e43e2a',0,.773,.02,1.26,.235,1.1,.115,smooth);
    B(outfit,'#ff6c36',0,.843,.02,1.23,.21,1.08,.104,smooth);
    B(outfit,ink,0,1.07,-.57,.23,.77,.13,.06);
    B(outfit,'#cb3b29',0,1.454,-.461,1.35,1.37,.39,.194,smooth).rotation.x=-.1;
    B(outfit,'#ff6430',0,1.458,-.39,1.335,1.34,.392,.195,smooth).rotation.x=-.1;
    B(outfit,'#ff8b38',0,1.973,-.365,.926,.078,.35,.035,smooth).rotation.x=-.1;
    for(const a of sid) {
      B(outfit,ink,.621*a,.94,0,.109,.46,.188,.05);
      B(outfit,'#283957',.651*a,1.151,.06,.212,.125,.73,.06,smooth);
      B(outfit,'#f4af47',.651*a,1.121,.37,.11,.053,.107,.02);
    }
    y=1.49;z=-.18;scale=1.22;
  } else if (type==='sofa'){
    for(const a of sid)for(const b of sid)B(outfit,'#713941',a*.757,.16,b*.361,.14,.327,.134,.036);
    B(outfit,'#087278',0,.406,0,1.931,.347,.995,.144,smooth);
    B(outfit,teal,0,.879,-.324,1.91,1.145,.429,.2,smooth).rotation.x=-.08;
    for(const a of sid) {
      B(outfit,'#44e3bf',a*.362,.64,.088,.712,.201,.943,.088,smooth);
      B(outfit,'#099f9f',a*.881,.701,.018,.349,.732,1.141,.163,smooth);
      C(outfit,'#2dd8bc',a*.881,1.001,.021,.185,1.129,.185,20).rotation.x=Math.PI/2;
      C(outfit,'#12ada7',a*.881,1.001,.599,.11,.036,.11,20).rotation.x=Math.PI/2;
      for(const b of sid)O(outfit,'#08828c',a*(b===1?.59:.31),1.01,-.527,.09,.09,.066,10);
    }
    y=1.082;z=-.096;scale=.969;tall=1.6;
  } else if(type==='lamp'){
    C(outfit,'#c96922',0,.124,0,.412,.12,.389,32);
    C(outfit,gold,0,.201,0,.397,.105,.232,32);
    C(outfit,'#714233',0,.802,0,.043,1.194);
    C(outfit,gold,0,.753,0,.057,.857);
    O(outfit,gold,0,.411,0,.301,.402,.301);
    C(outfit,'#ffd146',0,1.612,0,.715,.941,.421,32);
    C(outfit,'#ed8823',0,2.079,0,.439,.067,.424,32);
    C(outfit,'#ff9416',0,1.156,0,.726,.094,.713,32);
    C(outfit,'!#fff7b2',0,1.104,0,.69,.038,.69,32);
    O(outfit,'!#fffad1',0,1.106,0,.434,.41,.434);
    O(outfit,gold,0,2.172,0,.146,.165,.146);
    C(outfit,'#c66a29',.376,.891,.081,.013,.444);
    O(outfit,gold,.376,.691,.081,.1,.17,.1);
    y=1.595;z=.542;scale=1.01;tall=2.32;
  } else if(type==='bin'){
    C(outfit,'#1baa76',0,.779,0,.494,1.171,.609,18);
    C(outfit,'#096963',0,.219,0,.526,.163,.508,18);
    for(let i=0;i<14;i++){
      const ray=G(outfit);ray.rotation.y=i*2*Math.PI/14;
      B(ray,'#0e8768',0,.494,.533,.052,.389,.038,.015).rotation.x=.099;
    }
    C(outfit,'#07596a',0,1.356,0,.641,.131,.641,18);
    C(outfit,'#34d38d',0,1.448,0,.672,.096,.579,18);
    C(outfit,teal,0,1.541,0,.581,.121,.22,18);
    B(outfit,ink,0,1.644,0,.351,.135,.077,.034);
    y=1.001;z=.542;scale=.968;tall=1.76;
  } else if(type==='cart'){
    for(const a of sid){
      for(const b of sid)C(outfit,ink,a*.398,.146,b*.381,.132,.122).rotation.z=Math.PI/2;
      B(outfit,metal,a*.398,.283,0,.06,.081,1.053);
      B(outfit,metal,a*.452,.836,-.491,.056,1.224,.056).rotation.x=-.231;
      for(let i=-2;i<=2;i++){
        B(outfit,'#cce2f8',a*.473,.898,i*.23,.041,.62,.041);
        B(outfit,'#cce2f8',i*.223,.898,a*.464,.041,.62,.041);
      }
    }
    B(outfit,'#596990',0,.607,0,.988,.084,1.103,.04);
    B(outfit,'#837fff',0,.909,.499,.924,.625,.098,.047);
    B(outfit,'#453a9f',0,1.236,0,1.038,.122,1.061,.049);
    B(outfit,'#ff6a44',0,1.446,-.627,1.201,.122,.127,.056);
    B(outfit,'#d3924b',-.169,1.238,-.012,.588,.62,.59,.028).rotation.z=-.143;
    O(outfit,teal,.215,1.309,.178,.452,.56,.452);
    y=.959;z=.57;scale=.857;tall=1.65;
  } else if(type==='mirror'){
    for(const a of sid)B(outfit,'#975837',a*.319,.157,0,.125,.189,.832,.047);
    B(outfit,'#8e432d',0,1.15,0,1.118,1.961,.278,.131,smooth);
    B(outfit,gold,0,1.16,.06,1.123,1.916,.22,.102,smooth);
    B(outfit,'#93ddff',0,1.16,.178,.968,1.751,.098,.048);
    for(const a of sid)B(outfit,'#cff4ff',a*.26,1.17+a*.553,.229,.127,.498,.01).rotation.z=-.522;
    O(outfit,gold,0,2.165,0,.218,.2,.185);
    y=1.235;z=.247;scale=1;tall=2.3;
  } else {
    // Uniform, cap, moustache, flashlight
    B(outfit,'#26487d',0,1.114,0,.925,1.102,.656,.257,smooth);
    B(outfit,ink,0,.819,0,.943,.154,.703,.069);
    B(outfit,gold,0,.819,.352,.193,.14,.048,.023);
    B(outfit,ink,0,1.294,.346,.131,.424,.035,.017);
    B(outfit,gold,.189,1.349,.345,.148,.154,.044,.02).rotation.z=.785;
    B(outfit,'#e09566',0,1.963,.067,.875,.877,.782,.251,smooth);
    B(outfit,ink,0,2.084,-.062,.888,.564,.633,.185,smooth);
    B(outfit,'#37558b',0,2.377,.028,1.021,.336,.966,.151,smooth);
    B(outfit,dark,0,2.242,.265,.972,.094,.872,.044);
    C(outfit,gold,0,2.416,.517,.118,.053,.117,6).rotation.x=Math.PI/2;
    for(const a of sid){
      O(outfit,ink,a*.124,1.829,.466,.316,.145,.12).rotation.z=a*-.233;
      O(outfit,'#f4aa76',.441*a,1.957,0,.174,.278,.174);
      B(outfit,'#244573',a*.52,1.281,.083,.32,.517,.32,.151);
      O(outfit,'#f5a46d',a*.533,1.158,.391,.274,.288,.354);
    }
    C(outfit,dark,-.543,1.273,.497,.103,.621,.117).rotation.x=Math.PI/2;
    C(outfit,metal,-.543,1.273,.736,.116,.193,.18).rotation.x=Math.PI/2;
    C(outfit,'!#fff5b9',-.543,1.273,.838,.149,.02).rotation.x=Math.PI/2;
    O(outfit,'#ffaf78',0,1.929,.481,.212,.168,.184);
    y=2.03;z=.459;scale=.688;tall=2.61;
  }
  if(!guard){
    // A stitched price ticket visible from behind
    const ticket=G(outfit,type==='lamp'?.336:.202,type==='cart'?1.16:y+.048,type==='chair'?-.705:type==='mirror'?-.144:type==='lamp'?-.49:-.572);
    ticket.rotation.z=-.214;ticket.rotation.y=type==='lamp'?-.67:0;
    B(ticket,cream,0,0,0,.261,.349,.026,.012);
    B(ticket,'#ff5b38',0,.111,-.016,.246,.105,.012);
    for(let i=0;i<9;i++)B(ticket,ink,i*.024-.098,-.084,-.015,i%3?.009:.019,.085,.013);
    O(ticket,ink,0,.122,-.031,.04,.04,.018);
  }
  const face=G(body,0,y,z);face.scale.setScalar(scale);
  const mouth=G(face);
  if(!guard){
    if(type==='sofa') {
      B(mouth,dark,0,-.168,.041,.302,.117,.069,.032);
      B(mouth,cream,0,-.159,.077,.263,.077,.019,.009);
      for(const a of sid)B(mouth,ink,a*.051,-.159,.085,.011,.077,.014);
    }else{
      const surprised=type==='lamp'||type==='bin';
      O(mouth,dark,0,-.157,.058,surprised?.117:.208,surprised?.169:.147,.061);
      O(mouth,'#ff7970',.011,-.184,.079,surprised?.071:.123,.06,.02);
    }
  }
  for(const a of sid){
    const eye=G(face,.185*a,.082,0);
    O(eye,'!#fffaf1',0,0,.019,.355,.392,.239,hero?26:14);
    const side=hero?(type==='lamp'?-.058:type==='sofa'?.069:-.014):0;
    O(eye,dark,side-a*.024,-.007,.115,.205,.251,.095);
    O(eye,'!#ffffff',side-.03-a*.024,.046,.16,.062,.063,.029,12);
    O(eye,'!#fff9ff',side+.02-a*.024,-.056,.164,.024,.024,.016,8);
    O(eye,ink,a*.054,.216+(type==='lamp'?.035*a:0),.072,.237,.067,.067).rotation.z=guard?a*.451:type==='sofa'?a*.231:-a*.251;
    if(!guard)O(eye,'#fc7b54',a*.168,-.16,-.009,.122,.053,.05);
    eyes.push(s.batch(eye,false));
    const leg=G(body,a*(guard?.215:.249),guard?.748:.224,0);
    B(leg,guard?'#1f3358':dark,0,-.199,0,guard?.33:.116,guard?.572:.361,guard?.333:.12,.05);
    B(leg,ink,0,guard?-.592:-.313,.075,guard?.369:.253,guard?.244:.159,guard?.55:.349,.079,smooth);
    B(leg,guard?dark:cream,0,guard?-.709:-.392,.075,guard?.382:.259,.069,guard?.56:.35,.031);
    legs.push(s.batch(leg));
  }
  s.batch(mouth,false);
  s.batch(outfit);
  const shadow=s.shadow(root,0,0,type==='sofa'?2.97:2.08,1.776,.74);
  const halo=G(root,0,.05,0);
  R(halo,'!#58fadb',0,0,0,.796,.021).rotation.x=Math.PI/2;
  s.batch(halo,false);
  function pose(t,speed,freeze,active,down=false) {
    const running=Math.min(1,speed*.3);
    const step=t*(hero?5:12),walk=Math.sin(step)*running,blink=(t%3.78)>3.649;
    const awake=guard||!freeze;
    const lift=guard?0:(awake?.222:0);
    body.position.y=lift+(awake?.019*Math.sin(t*3.5)+Math.abs(walk)*.088:0);
    body.rotation.z=down?1.39:walk*.091+(awake&&!guard?.028*Math.cos(t*2.7):0);
    body.rotation.x=running*.123;
    if(down)body.position.y=.797;
    legs.forEach((l,i)=>{l.rotation.x=(i?-1:1)*walk*.915;l.visible=awake;});
    for(const eye of eyes){eye.visible=awake;eye.scale.y=blink||down?.074:1;}
    mouth.visible=awake;
    halo.visible=!!active;
    halo.scale.setScalar(.985+.096*Math.cos(t*8));
  }
  return {root,body,shadow,tall,pose,type};
}
