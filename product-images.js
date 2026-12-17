/* صور الأصناف — صور مجانية من Pexels (ترخيص Pexels: استخدام تجاري مجاني، بدون شرط ذكر) */
const PRODUCT_IMG = {
  p1: 'p1.jpg',
  p2: 'p2.jpg',
  p3: 'p3.jpg',
  p4: 'p4.jpg',
  p5: 'p5.jpg',
  p6: 'p6b.jpg',
  p8: 'p8b.jpg',
  p9: 'p9.jpg',
  p10: 'p10.jpg',
  p13: 'p13.jpg',
  p14: 'p14.jpg',
  p18: 'p18.jpg',
  p19: 'p19.jpg',
  p20: 'p20.jpg',
};
/* نفس الصورة معرّفة بمصدرها للتوثيق */
const PRODUCT_IMG_SRC = {
  p1: 'https://www.pexels.com/photo/13838840/',
  p2: 'https://www.pexels.com/photo/29273199/',
  p3: 'https://www.pexels.com/photo/28222774/',
  p4: 'https://www.pexels.com/photo/13791545/',
  p5: 'https://www.pexels.com/photo/13776830/',
  p6: 'https://www.pexels.com/photo/29273200/',
  p8: 'https://www.pexels.com/photo/23877646/',
  p9: 'https://www.pexels.com/photo/10174127/',
  p10: 'https://www.pexels.com/photo/8989555/',
  p13: 'https://www.pexels.com/photo/3605077/',
  p14: 'https://www.pexels.com/photo/19993066/',
  p18: 'https://www.pexels.com/photo/37166939/',
  p20: 'https://www.pexels.com/photo/35392698/',
};
/* كروت الصور محتاجة ارتفاع أكبر شوية عن الرسومات */
document.head.insertAdjacentHTML('beforeend', '<style>.pcard-media{height:146px}@media(max-width:900px){.pcard-media{height:120px}}</style>');
