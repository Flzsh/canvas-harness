/* Canvas Harness companion: the drawing. A small pony in a red harness: its colours, its still picture and whose
   companion it is. How it moves is pet-film.js. No Canvas data is read here. Creator: Flzsh. */
(function(root){
 'use strict';
 // Coats are plain paint: body, its shade, mane and tail, their shade, muzzle.
 const COATS={
  oat:{label:'Oat',coat:'#F1DEC0',shade:'#D9B98C',mane:'#C96442',maneshade:'#93402A',muzzle:'#F6C9B4'},
  chestnut:{label:'Chestnut',coat:'#C98B5E',shade:'#9C6039',mane:'#5A3A28',maneshade:'#38221A',muzzle:'#E8B796'},
  dapple:{label:'Dapple grey',coat:'#D9DEE2',shade:'#A9B5BF',mane:'#6F7F8C',maneshade:'#4B5966',muzzle:'#EFD5CF'},
  ink:{label:'Ink',coat:'#5B5753',shade:'#3B3836',mane:'#2A2826',maneshade:'#171615',muzzle:'#A3968E'},
  sage:{label:'Sage',coat:'#C9D4B4',shade:'#9DB081',mane:'#5E7F45',maneshade:'#3E5A2D',muzzle:'#F0D6C8'},
  rose:{label:'Rose',coat:'#F3D3D0',shade:'#DDA6A4',mane:'#A84A5C',maneshade:'#76303F',muzzle:'#F8E3DC'}
 };
 const HARNESS={red:'#E2463B',clay:'#D97757',gold:'#E2B865',forest:'#5E7F45',ocean:'#3F8FCC',iris:'#8E63B8'};
 const POSES=['stand','walk','trot','lie','sleep','read','eat','cheer','flag','fall','held'];
 // THE STILL DRAWING: one frame standing and one asleep, as outlines in tenths of a unit. The page draws the moving ones
 // (pet-film.js) over it; previews, the popup and the bubble show it as it is.
 const STILL={
  stand:{
   coat:'M574 -89q4 1 11 8q8 8 9 18q2 11 1 19q0 9 7 9q7 0 14 2q7 1 17 8q10 6 16 12q5 7 9 16q4 10 7 25q4 15 21 36q17 22 26 36q9 15 13 23q4 7 7 19q3 11'
    +' 3 17q0 5-3 15q-3 11-6 17q-4 5-12 14q-8 8-16 13q-7 5-16 9q-8 4-20 7q-11 4-24 6q-14 2-28 3q-15 1-19 3q-5 3-8 8q-3 6-8 23q-5 18-7 44q-3 25-5 3'
    +'8q-2 13-7 26q-4 13-14 28q-9 15-12 22q-3 7-4 13q-2 7 0 22q1 14 0 19q-1 4-9 20q-7 16-8 20q-1 3-1 12q1 9 3 12q2 3 6 24q4 21 0 24q-4 4-12 5q-9 1'
    +'-13 4q-3 4-9 6q-7 1-31 2q-24 1-35 0q-11-1-17-2q-6-2-9-4q-3-3-3-6q0-3 3-18q3-14 4-21q0-7 5-17q6-10 7-14q1-4 2-19q1-16-1-24q-2-7-3-8q-2-1-28-1'
    +'q-26 1-38-1q-13-2-13 14q0 16 3 25q4 9 10 17q6 8 7 10q1 3 5 22q4 18 2 21q-2 3-9 5q-7 2-31 3q-24 1-28 3q-3 3-14 4q-11 2-35 2q-24 0-37-2q-12-2-'
    +'15-6q-3-4 1-20q4-17 3-24q0-6 3-16q3-10 3-15q0-6-4-23q-4-18-2-31q1-13 0-24q0-12-7-35q-7-24-9-22q-1 1-11 50q-10 48-14 53q-4 4-7 4q-3 0-7-4q-3-'
    +'3-6-16q-4-13-6-8q-3 5-7 8q-5 4-8 3q-2-1-5-4q-3-3-5-16q-2-14-9-6q-7 8-9 9q-2 1-4 0q-2-1-6-4q-3-4-3-10q0-7 3-42q4-34 2-56q-1-22 0-28q1-6 3-12q'
    +'2-6 6-11q4-4 11-11q7-6 15-10q8-3 25-8q17-5 38-16q22-11 27-12q6 0 14 2q9 3 19-3q10-5 26-8q16-4 29-3q13 0 36 7q24 6 30 5q5 0 16-10q10-11 7-17q'
    +'-2-6-1-15q0-9 3-13q2-5 9-12q7-7 7-12q1-5 3-10q2-5 10-13q8-9 7-14q0-5 3-13q3-8 8-14q6-7 17-15q12-9 31-30q20-21 15-33q-5-12-7-25q-3-12-2-25q1-'
    +'14 6-25q4-11 9-16q6-6 13-6q6-1 10 1q3 1 8 7q6 5 10 12q4 6 10-7q7-13 13-18q5-6 10-8q5-3 10-2z',
   shade:'M692 200q22-1 17 3q-4 5-10 9q-7 4-16 9q-9 4-27 9q-18 5-35 6q-17 1-26 3q-8 3-12 7q-4 4-9 16q-5 11-6 12q-2 1-10-2q-8-3-16-9q-7-7-14-19q-6-13-1'
    +'2-29q-5-16 2-17q7 0 32 2q26 2 73 2q48 0 69-2zM487 558q-10 1-12-5q-2-5-2-10q0-5 7-24q7-19 7-23q1-5 0-13q-1-8 7-15q9-6 4-9q-6-4-8-9q-3-5-4-12q'
    +'-2-6-1-16q1-9 5-15q4-6 11-9q6-3 17-3q11 0 17 2q6 1 8 3q1 2-7 15q-9 13-12 22q-4 9-5 18q0 10 1 20q1 10 0 17q-2 7-9 20q-7 14-8 18q-1 4 0 15q0 1'
    +'0-3 12q-3 1-13 1zM408 441q3 6 4 17q0 11-1 16q-2 6-5 5q-3-1-29 0q-26 0-39-2q-13-2-15-1q-2 1-2 19q-1 18 1 24q2 6 8 16q6 9 5 12q0 2-16 4q-16 1-'
    +'31 1q-16 0-17-1q-2-1-8-13q-6-11-6-17q0-5 2-8q1-3 3-12q1-8-5-14q-5-6-11-16q-5-10-8-18q-2-8-2-13q0-5 2-11q2-5 6-9q3-3 12-6q10-4 17-4q8 0 26 3q'
    +'19 3 47 3q27 0 33 2q6 1 12 5q6 3 10 8q4 4 7 10z',
   muzzle:'M717 130q5-1 8 7q3 8 4 18q1 9-2 19q-3 11-7 17q-4 6-10 12q-5 5-11 9q-7 4-16 9q-10 4-17 4q-7 0-12-1q-6-2-10-4q-3-3-15-21q-12-17-12-20q0-4 2-7q'
    +'2-4 15-17q14-14 19-17q5-3 18-6q13-3 27-2q14 2 19 0z',
   blaze:'M726 149q-1 1-5 2q-5 0-6-5q-2-5-7-12q-4-8-25-31q-22-24-33-44q-12-20-12-21q0-1 3-1q2-1 4-3q2-1 5-1q3 1 13 11q11 11 30 38q18 27 24 39q5 12 7 1'
    +'9q3 8 2 9z',
   cheek:'M583 170q0 3-1 6q-2 3-5 4q-3 2-10 3q-7 1-15-3q-8-4-10-7q-2-4-2-6q0-3 4-7q4-4 11-5q8-1 16 2q8 4 10 7q2 3 2 6z',
   ear:'M584 -74q3-2 4 0q2 1 3 5q1 3 1 12q1 9 0 18q0 10-2 12q-2 3-7 3q-4 0-7-2q-2-2-1-13q2-12 4-22q2-10 5-13zM528 34q-3 2-7-1q-4-3-6-6q-2-4-6-24q-4-'
    +'20-4-35q0-15 2-21q3-6 5-8q3-2 6-1q3 0 7 5q4 5 9 15q4 11 5 19q2 8 1 13q0 4-5 11q-5 7-3 15q1 7 0 12q-2 4-4 6z',
   hoof:'M185 600q-1-2 2-18q4-16 7-19q4-3 10-5q6-1 24-1q18 1 26 0q9-1 13-4q3-3 7-4q3-1 14 0q12 1 25 0q13-1 19-3q7-2 9 0q2 1 3 3q1 3 5 22q4 18 2 20q-2'
    +' 2-8 4q-6 1-30 2q-24 1-28 4q-3 2-14 4q-11 1-43 0q-31 0-36-2q-5-1-7-3zM393 610q-2-2 0-18q3-15 6-19q2-4 9-5q6-2 33-2q26 0 29-1q3-1 6-4q2-4 12-'
    +'5q10-1 13-3q3-2 6 1q3 2 7 21q5 20 4 21q0 2-2 4q-3 2-11 3q-9 1-14 5q-5 5-21 6q-16 2-40 1q-24-1-29-2q-5-1-8-3z',
   mane:'M534 -19q-1-13 1-15q1-1 4-1q4 0 20 3q17 2 33 1q17-1 26 2q10 2 18 8q7 5 12 10q4 6 8 15q3 9 6 23q3 15 2 16q-2 1-9-4q-7-5-9-2q-2 2-6 3q-5 1-7 1'
    +'3q-3 12-7 15q-3 4-6 3q-3-1-11-9q-8-8-20-16q-12-8-22-13q-11-4-20-7q-10-3-13-2q-3 1-6-3q-2-3-3-7q-1-4 0-7q1-3 6-8q4-5 3-18zM472 57q24-24 25-22'
    +'q2 2 0 8q-3 6-4 12q-1 7 0 34q1 27 0 35q-1 8-6 27q-5 19-8 37q-2 19-4 21q-3 2-6-1q-4-2-6-1q-2 2-5 22q-3 19-6 20q-3 1-6-3q-3-3-4-3q-1 1-3 6q-1 '
    +'5-2 13q-1 8-4 10q-2 3-5 3q-3 0-7 10q-4 10-9 31q-4 20-7 21q-2 2-9-5q-6-8-10 2q-3 11-6 12q-2 2-16-8q-13-10-21-19q-7-9-9-17q-3-7-1-14q1-6 4-12q'
    +'3-5 9-10q5-5 9-15q4-10 13-19q9-8 7-14q-3-7-2-16q1-9 3-13q3-5 10-12q6-7 7-12q0-5 3-10q2-5 10-13q7-8 7-13q0-6 3-14q3-8 7-13q4-5 15-13q11-8 34-'
    +'32zM208 249q7 2 9 4q1 3-11 15q-12 13-20 28q-8 15-11 30q-3 16-1 28q1 13-11 71q-13 59-14 62q-1 3-3 5q-2 2-5 3q-3 1-7-3q-3-4-7-20q-4-17-8-7q-4 '
    +'10-7 12q-4 2-8-1q-4-3-6-20q-2-16-11-5q-8 10-10 11q-3 0-6-3q-3-3-3-10q0-8 3-41q3-34 2-55q-1-21 0-31q2-10 5-15q3-6 8-11q5-5 12-9q7-4 28-11q21-'
    +'7 42-17q22-11 27-12q6-1 13 2z',
   maneshade:'M155 334q4-1 7 3q3 3 5 10q1 6 1 18q0 11-1 19q-2 7-4 13q-2 6-7 14q-5 9-11 21q-6 13-12 18q-5 5-7 0q-1-4-4 0q-3 5-12 0q-9-6-10-12q-1-6-3-5q-1 1'
    +'-2-1q-1-2 2-18q4-17 4-33q1-15 7-21q5-6 24-16q20-10 23-10z',
   pen:'M578 -91q5 1 10 5q4 3 6 7q2 3 3 14q2 11 1 19q0 8 2 6q3-1 4 2q0 4 6 3q6-1 12 0q6 1 15 7q10 5 14 8q4 4 7 10q4 6 6 18q3 12 6 23q3 12 18 29q15 1'
    +'8 26 34q11 16 14 21q2 6 6 18q4 12 4 23q0 11-4 23q-3 12-7 18q-4 6-10 13q-6 7-13 12q-7 5-22 11q-15 6-27 9q-12 3-32 3q-20 0-24 1q-4 1-9 8q-5 7-'
    +'8 16q-4 9-6 18q-2 10-4 36q-2 26-5 38q-2 11-7 27q-6 16-17 34q-12 19-13 25q-2 6-1 12q1 6 0 9q-1 3 1 7q1 4 0 9q-1 6-8 21q-7 14-9 20q-1 6 0 13q0'
    +' 6 2 9q2 3 5 18q3 15 3 23q1 8 0 12q0 3-4 5q-3 3-11 4q-9 1-13 3q-3 2-17 3q-14 1-17 3q-4 1-31 0q-28 0-34-2q-7-2-9-4q-2-2-3-5q0-4 4-21q4-17 3-2'
    +'1q0-4 2-10q2-5 7-13q5-8 7-12q1-4 2-15q1-11 0-17q-1-6-3-9q-2-3-4-4q-3-1-19-1q-15 0-20-1q-4-1-8 0q-4 1-13 0q-9-1-12 1q-3 2-3 15q0 13 3 20q3 7 '
    +'7 13q4 6 6 8q2 2 4 5q2 3 6 22q4 18 4 22q0 4-1 6q-2 1-8 3q-7 3-21 5q-13 2-22 3q-9 1-12-1q-2-1-9 1q-6 2-21 3q-15 2-32 2q-16 0-26-2q-10-1-16-3q'
    +'-6-3-7-6q-2-4 2-20q4-16 4-25q0-10 2-16q2-6 2-12q0-5-5-23q-5-18-3-38q2-20 1-25q0-5-2-12q-1-8-5-17q-3-8-5-9q-2-1-8 33q-7 34-9 45q-3 11-6 15q-2'
    +' 3-7 4q-4 2-9 0q-4-2-9-13q-4-11-7-7q-2 3-6 5q-4 1-9 0q-5-2-7-4q-2-2-2-6q0-4-2-10q-2-7-5-3q-3 5-6 6q-3 1-8 0q-4-1-8-5q-3-4-3-13q0-10 1-12q0-3'
    +' 0-8q-1-5 2-31q3-26 2-49q-1-23 0-29q1-6 4-12q2-6 10-15q8-9 12-11q4-3 15-8q10-5 21-8q11-3 36-14q25-12 33-12q8 0 13 1q5 2 19-5q15-7 23-8q8-2 2'
    +'0-2q12 0 19 1q7 1 15 3q9 2 25 7q15 5 18 5q2-1 11-11q9-9 8-14q-2-5-1-15q1-9 4-17q4-7 11-14q7-6 7-11q1-4 2-9q1-4 4-8q3-4 6-7q4-4 4-9q0-6 3-15q'
    +'4-10 7-13q3-4 14-14q11-10 32-31q21-22 18-32q-4-9-7-22q-3-13-3-28q0-15 3-23q2-9 4-13q2-5 7-9q4-5 7-6q3-2 9-2q7 0 12 2q5 3 12 11q7 8 8 7q1-2 2'
    +' 0q1 1 6-7q5-8 13-16q8-8 14-9q5-1 11 0zM542 -45q-2 10 16 13q18 4 24 3q5 0 6-9q1-9 0-18q0-9-2-13q-1-3-3-7q-3-3-8-5q-4-2-9 0q-5 2-7 5q-3 3-9 1'
    +'2q-5 9-8 19zM511 -66q-4-2-8-2q-4 0-7 4q-4 3-8 11q-4 8-5 16q-2 8-1 20q1 13 4 24q3 11 5 15q2 5 7 7q5 1 6 3q1 2 0 5q-1 3-3 5q-2 3-3 5q-1 3-2 10'
    +'q-1 8-1 14q0 6 2 11q1 5 1 21q1 15 0 22q0 7-2 13q-1 7-6 19q-4 12-4 15q-1 3-2 3q-1 1-2 15q-1 15-2 18q-1 2-4 6q-4 3-9 2q-5-2-6 3q-2 5-2 15q-1 1'
    +'0-3 15q-2 5-5 6q-2 1-8 0q-5-1-7 11q-2 11-4 13q-1 1-5 3q-3 1-7 9q-3 9-7 27q-4 18-5 21q-1 3-3 5q-2 1-4 1q-3 0-8-4q-5-4-6 1q-1 5-3 8q-2 3-6 3q-'
    +'3 0-6-1q-4-2-18-15q-15-14-21-23q-6-8-7-13q0-6 0-12q1-6 3-11q3-4 7-9q4-5-12-10q-16-6-30-9q-14-3-20-4q-7 0-15 2q-7 1-24 9q-17 8-20 8q-4 0-10 6'
    +'q-7 6-13 16q-7 11-10 19q-2 7-4 22q-2 15-1 18q1 3 1 8q0 4 3 9q2 4 5 16q3 11 5 15q2 4 6 22q4 19 4 32q0 14-2 24q-2 11 3 27q5 17 5 23q1 5-1 18q-'
    +'2 12 6 13q8 1 27 1q19-1 19-2q1-2-5-11q-6-9-7-16q0-8 2-15q3-7 4-13q1-6 3-11q2-5 8-11q6-5 9-5q3-1 9-4q7-3 15-3q8 0 12 0q4 1 8 1q4-1 20 2q16 2 '
    +'30 3q14 1 24 1q9 0 10-2q1-1 5-1q4 0 7 2q3 1 5 4q2 2 5 9q4 8 5 19q1 11-2 25q-2 14-8 24q-5 10 3 11q8 1 28 1q20 0 21-2q1-1 0-5q-1-3-1-11q0-9 7-'
    +'27q6-18 6-29q-1-12 0-16q1-4 5-10q4-6 6-4q1 2 0 6q-1 4 0 15q2 11 0 18q-1 8-6 19q-4 11-6 18q-1 7 1 12q1 5 7 4q5-1 5-15q0-15 8-33q9-18 8-33q0-1'
    +'5 1-20q1-5 5-15q4-10 13-25q9-15 14-27q4-11 7-25q3-14 4-33q2-19 3-29q2-9 4-20q3-10 6-18q4-8 8-14q4-6 13-10q10-4 15-5q4-1 12 0q9 0 16-1q6 0 23'
    +'-4q16-3 22-6q6-2 16-8q9-6 13-10q4-4 7-9q3-5 5-10q2-5 4-13q1-8 0-19q-2-10-3-14q-1-4-6-12q-4-9-10-18q-7-9-22-29q-16-20-18-22q-2-1-4-5q-3-4-5-6'
    +'q-1-1-7 1q-5 1-7 5q-2 3-3 9q-1 5-3 10q-2 5-5 7q-2 1-4 1q-3 0-7-2q-4-1-12-10q-8-8-20-15q-11-7-21-11q-10-4-15-5q-5-1 2-2q8-2-2-4q-9-3-13-3q-4 '
    +'1-7-4q-2-4-2-8q0-4 1-6q1-3 5-8q4-4 4-7q0-4-1-12q-2-8-4-15q-2-6-6-14q-4-8-7-11q-4-3-7-4zM547 -26q-1 1-1 9q0 8-1 11q-1 2-5 7q-4 5-4 8q0 3 7 6q'
    +'7 3 11 4q5 1 15 6q9 5 23 13q13 9 22 16q8 8 9 6q2-2 3-11q2-10 5-13q2-3 10-8q8-5 5-14q-2-10-5-14q-2-4-11-10q-9-6-15-6q-6-1-16-1q-9 1-12 0q-3-2'
    +'-8-2q-4 0-13-3q-10-3-14-4q-4-1-5 0zM515 34q-3-4 4-5q7-1 10-1q4 1 4 2q1 0-1 4q-1 3-4 4q-3 1-7 0q-4-1-6-4zM480 74q1-11-14 4q-14 15-22 21q-7 5-'
    +'12 10q-4 6-6 13q-2 6-1 11q1 4 0 6q0 3-7 10q-7 7-8 10q-1 3-2 10q-1 7-3 10q-1 2-6 6q-5 5-8 11q-3 7-3 12q0 4 2 10q3 6 3 9q0 4-8 11q-8 8-15 15q-'
    +'6 7-8 11q-2 4-7 8q-5 5-10 13q-4 8-4 12q0 5 5 13q5 8 17 18q12 10 13 9q1 0 3-5q1-4 5-9q3-5 7-5q3 1 7 4q3 3 5 3q1 0 2-9q2-9 9-27q6-17 6-20q0-2 '
    +'1-4q2-2 4-2q2 0 3-7q1-7 3-10q2-4 2-8q1-4 2-5q0-2 2-2q2-1 6 2q4 2 5-5q1-7 4-20q4-14 7-15q2-1 6 1q3 1 5-2q1-3 2-14q1-11 6-28q5-16 5-30q0-14-2-'
    +'25q-1-11-1-21zM689 167q-4 0-6-2q-3-3-2-6q0-4 2-6q3-3 6-3q4 0 6 2q3 3 2 6q0 3-2 5q-2 3-6 4zM674 198q1 2-10 2q-11 1-16-1q-6-1-14-6q-9-4-11-6q-'
    +'2-2-2-4q0-2 12 3q12 5 26 7q14 3 15 5zM202 261q0-1-5 0q-4 1-25 10q-20 9-41 17q-21 7-27 10q-5 3-11 10q-6 7-8 16q-2 10-2 13q1 4 1 22q0 19-1 29q'
    +'-2 11-2 30q-1 20 1 20q1-1 6-7q4-6 8-6q3 0 7 4q3 4 4 15q1 10 2 11q1 0 3-5q3-6 5-8q2-2 6-2q4 0 7 3q3 3 6 14q3 10 5 8q1-2 7-38q7-36 11-50q5-14 '
    +'4-23q0-8 4-26q4-19 10-31q6-12 11-19q4-7 9-12q5-4 5-5zM320 544q3-1 0-5q-3-4-6-12q-3-7-4-11q-1-4 0-8q0-3 0-16q0-13-9-16q-8-2-13-1q-4 0-7 2q-4 '
    +'2-7 6q-3 5-5 13q-2 8-1 17q1 8 0 15q-2 6 1 10q2 5 9 6q8 0 13 2q5 1 15 0q10-1 14-2zM292 559q-12 0-10 9q1 10 2 15q2 6 3 7q1 1 10 0q10 0 23-3q14'
    +'-3 15-4q1-1 0-9q-2-8-3-13q-2-5-9-5q-8 1-13 2q-6 1-18 1zM493 562q-4 0-4 3q-1 3 2 14q2 11 3 12q0 1 5 0q5 0 2-13q-2-14-3-15q-1-1-5-1zM275 590q1'
    +'-1-1-9q-1-7-3-11q-2-5-3-6q-1 0-4 0q-3 1-28 0q-26 0-28 1q-1 0-3 3q-2 3-3 12q-2 9-1 10q0 2 6 3q6 1 25 1q20 0 26-2q6-1 11-1q5 0 6-1zM407 588q-2'
    +' 10 0 11q2 2 25 2q22 1 35-1q12-1 13-2q1-1 1-3q0-2-2-11q-2-10-3-11q-1-1-18 0q-16 1-20 1q-4-1-15-1q-11 0-13 2q-1 2-3 13z',
   eye:'M590 148q-3 0-7-2q-4-1-7-5q-3-5-5-9q-1-4-1-11q0-8 4-16q4-8 8-11q4-3 8-4q4-1 8 0q3 1 7 4q3 3 5 8q2 4 2 12q0 9-4 18q-5 9-10 12q-5 4-8 4z',
   glint:'M588 114q-4 2-6 0q-3-2-4-5q-1-3 0-5q1-3 5-6q4-2 6 0q3 1 4 4q1 3 0 6q-1 4-5 6z',
   rtack:'M376 484q-5 3-10 4q-6 1-10-1q-4-2-11-7q-7-5-14-4q-8 0-9-1q-2-2-6-8q-4-6-7-15q-4-10-8-30q-4-20-12-22q-8-2-24 3q-16 4-19 3q-3-1-8-7q-5-6-7-14q'
    +'-2-9-1-22q0-14 2-31q3-16 6-33q4-16 7-26q4-11 8-19q4-8 11-16q6-8 10-10q3-2 12-3q10-1 43 6q33 6 34 7q2 1-2 12q-5 11-10 16q-5 4-7 9q-3 4-5 12q-'
    +'2 8-1 13q1 4 4 10q4 6 12 12q8 5 14 8q6 2 8 5q2 2 2 9q1 8 0 23q-2 15-3 19q-1 4-5 8q-3 3-21 8q-17 5-18 7q-1 3 2 20q4 16 8 25q4 9 8 14q3 4 7 6q'
    +'3 2 13 3q10 1 10 2q1 2-3 5z',
   rshade:'M303 418q0-4 12-3q12 1 16 16q3 14 9 26q6 11 9 15q4 4 7 5q4 2 12 3q9 1 6 3q-3 2-8 2q-5 1-9 0q-4-2-12-7q-7-5-14-5q-8 0-12-5q-3-5-6-13q-4-8-7-2'
    +'0q-2-12-3-17z',
   trim:'M365 386q0 8-4 8q-5 0-5-10q-1-9-17-9q-15-1-27-2q-12-1-40-2q-28 0-29 2q-2 2-2 9q0 7-2 7q-3 0-3-9q0-9-2-10q-2-2-1-11q0-10 3-13q3-4 5-20q2-17 5'
    +'-32q4-15 11-32q7-16 14-24q7-8 11-10q3-1 9-1q6 1 1 2q-4 1-9 5q-5 4-12 16q-7 11-12 26q-5 15-9 37q-4 22-4 26q0 4 4 5q3 1 55 4q51 2 53 0q2-1 3-9'
    +'q1-8 2-8q1 0 4 2q2 2 1 9q-1 7 3 7q4 1 5 2q0 1-1 12q-2 10-6 11q-4 1-4 2q-1 1 0 10z',
   zig:'M368 358q7 8 6 9q-1 2-2 2q-1 1-7-5q-5-6-14 2q-9 7-16-1q-7-8-16-1q-8 7-13-1q-6-7-14 0q-8 7-15-1q-7-8-16-1q-8 8-13 0q-5-8-9-4q-5 4-5 2q-1-2 4-'
    +'7q5-6 11 2q5 7 14 0q8-6 15 1q7 8 15 1q8-7 14 1q5 7 14 0q8-7 15 1q7 8 16 0q9-8 16 0z',
   rpen:'M393 482q-1 2-5 3q-4 0-10 3q-6 2-18 3q-12 0-21-1q-8-2-10-1q-2 1-3 3q0 2-11-9q-10-10-13-14q-3-5-3-6q1 0 5 0q4 0 4 0q1-1-3-11q-4-10-6-19q-2-10'
    +'-3-14q-1-5 0-8q0-2-1-5q-1-3-5-5q-3-1-8-2q-5 0-18 4q-13 4-17 4q-3 1-11-4q-7-5-10-16q-2-11-2-15q0-5 2-26q2-20 4-38q3-17 5-26q3-9 6-18q4-10 1-1'
    +'0q-3 0-3 0q-1-1 1-5q2-4 6-8q3-4 6-8q3-3 11-7q7-5 10-6q4-1 13-1q10 0 24 3q15 2 31 8q16 5 21 1q6-3 12 2q6 6 5 9q-2 3-8 8q-6 5-8 11q-2 6-9 12q-'
    +'7 6-10 13q-3 7-3 11q0 4 4 10q3 7 8 11q4 3 9 6q4 3 9 5q5 2 6 2q1 0 3-2q1-2 2-2q1 0 6 4q4 5 5 6q0 2-3 1q-2-1-3 4q-1 5-4 9q-2 4-3 17q-1 14-2 19'
    +'q-2 5-7 9q-5 4-14 6q-10 2-16 4q-6 2-6 4q-1 1-1 5q0 4 1 11q0 7 2 12q1 6 5 14q4 7 8 11q5 5 8 6q3 2 16 2q12-1 17 4q4 4 2 7zM240 387q4 7 9 8q4 0'
    +' 15-3q11-4 18-4q7 0 11 1q4 1 12 6q8 4 12 5q5 1 16-3q10-4 17-5q6-1 11-3q4-2 6-18q3-17 2-20q0-4-2-6q-2-3-6-6q-5-3-13-9q-7-6-13-13q-5-7-8-14q-2'
    +'-8 0-15q1-8 5-12q3-5 7-10q5-5 7-9q1-5 1-6q-1 0-10-2q-9-2-29-7q-20-5-25-5q-5 1-13 7q-9 6-13 15q-4 9-8 23q-5 15-9 43q-4 28-5 37q0 9 0 13q1 4 5'
    +' 12zM314 412q-4 0-4 4q-1 5 0 12q1 8 5 19q4 12 7 15q2 3 8 6q6 4 9 5q2 0-1-4q-3-4-8-12q-4-8-6-14q-1-6-2-17q-1-12-3-13q-1-1-5-1z',
   ctack:'M584 328q2 10-1 13q-4 4-8 5q-4 2-9 3q-5 1-13 0q-7-1-12-5q-4-4-13-5q-8-2-21-6q-12-4-38-17q-27-12-41-21q-14-10-15-13q-2-3 3-12q5-9 9-5q5 3 6-4'
    +'q1-7 3-8q1-2 16 8q16 10 28 16q12 6 22 10q11 4 24 8q12 3 21 4q8 0 12-2q4-2 5-7q2-5 3-6q2-2 5 0q2 2 4 7q2 4 3 10q0 5 2 11q3 6 5 16zM542 341q-1'
    +' 2 4 4q5 2 12 2q7 0 13-2q6-2 9-4q3-2 0-15q-2-13-6-18q-3-4-8-7q-5-2-9-1q-3 1-1 5q3 4 0 14q-3 10-5 14q-1 4-5 5q-4 1-4 3z',
   cpen:'M593 339q-1 4-5 9q-5 5-12 7q-7 2-9 6q-1 3-9 3q-8 1-9-1q-1-1-1-5q0-4-5-6q-6-3-8-5q-2-3-6-3q-4 0-16-4q-11-3-42-16q-31-12-41-18q-11-7-13-6q-3 1'
    +'-4-1q-2-1-1-4q0-3-1-5q-1-3 0-8q0-4 4-12q4-8 6-9q2-1 4 0q2 1 3-5q1-6 3-10q3-4 3-6q-1-2 0-3q1-1 11 5q10 7 9 10q-2 3-6 4q-5 1 3 5q7 5 31 15q24 '
    +'10 41 15q17 6 23 7q5 0 9-2q5-3 4-8q0-5 0-9q1-4 3-6q1-3 3-4q2-2 7 3q5 5 5 7q0 3 3 9q3 6 4 13q1 8 3 13q2 5 2 9q0 4 2 8q2 4 2 8zM544 333q2-1 4-'
    +'11q3-9 3-11q0-1-9-2q-9-1-22-5q-14-4-35-13q-22-8-34-15q-13-7-14-7q-1 0-1 3q0 4-2 6q-2 2-4 3q-3 1-7 0q-3-1-4 0q-1 1 1 3q1 1 12 8q10 6 37 17q26'
    +' 11 44 18q18 6 24 7q6 0 7-1zM568 317q-2-4-4 0q-2 3-5 13q-2 10 0 10q3 0 7-2q5-2 4-10q-1-8-2-11z',
   bell:'M547 344q-4-2-4-3q0-1 4-2q4-2 6-6q1-4 4-14q3-10 1-14q-3-4 1-4q3-1 7 2q5 2 8 8q4 7 5 17q2 11-1 13q-2 1-8 3q-5 1-12 1q-7 0-11-1z'
  },
  sleep:{
   coat:'M87 470q-1-4-1-13q1-10 5-18q4-7 10-13q7-7 24-18q17-12 38-32q21-19 29-21q7-1 16 2q9 3 20-3q12-5 23-8q12-3 26-3q15 0 38 5q24 6 30 5q7-1 10-6q2'
    +'-5 9-12q8-7 11-9q4-2 17-5q14-3 17-5q3-2 15-5q12-3 20-13q9-9 14-12q5-3 16-5q11-2 20-7q9-5 18-7q8-2 14-6q5-4 11-7q6-3 26-8q19-4 40-15q21-11 23'
    +'-22q2-11 8-27q6-15 10-20q3-5 14-15q11-9 15-10q4-1 8 0q5 0 10 5q5 5 7 9q2 3 12-4q10-8 14-10q5-2 10-2q5 0 8 2q4 2 8 7q4 6 5 9q1 3 0 7q-1 4-10 '
    +'25q-9 22 6 31q16 9 21 14q6 6 11 15q5 9 6 15q1 5-4 28q-4 22 0 60q4 38 4 57q0 18-3 29q-3 11-8 18q-4 7-13 16q-9 8-15 11q-6 3-16 5q-9 2-20 2q-11'
    +' 0-26-3q-14-3-24-6q-10-4-21-9q-10-5-23-13q-13-9-19-10q-7-2-12 0q-5 2-12 10q-7 9-17 29q-9 21-9 33q1 12 8 26q6 13 6 23q0 10-3 18q-3 7-12 15q-9'
    +' 8-19 10q-10 2-21 5q-10 3-28-2q-18-4-23-2q-6 1-15 2q-9 1-12 3q-4 2-25 5q-20 3-23 1q-3-1-8-8q-6-7-8-8q-2-1-16-3q-15-2-31 1q-17 3-23 2q-6 0-12'
    +'-3q-6-3-20-12q-13-8-11 1q1 9-4 13q-5 5-7 4q-2 0-12-10q-10-10-15-5q-6 5-9 4q-4 0-14-12q-10-11-11-8q0 3-4 6q-3 4-6 4q-4 1-7-2q-4-4-25-36q-20-3'
    +'2-33-46q-12-14-16-22q-4-7-5-11z',
   shade:'M728 473q12 4 5 6q-7 2-18 2q-11 0-26-3q-15-3-25-7q-10-3-21-9q-10-5-23-13q-12-8-19-9q-7-2-14 1q-8 3-12 8q-5 6-18 31q-13 25-18 26q-4 1-11-2q-7'
    +'-2-10-6q-4-4-6-9q-2-5-2-9q0-4 4-19q4-15 9-27q6-13 15-23q10-11 15-14q5-3 11-4q6-2 18 2q12 3 27 14q16 12 45 28q30 17 46 25q15 7 28 11zM409 538'
    +'q0-13 4-15q3-2 7-1q4 0 10 3q6 3 12 7q6 5 10 10q4 4 12 19q7 15 12 20q5 4 14 7q10 3 27 4q18 1 19 1q1-1 3-4q1-3 2-10q1-8-4-19q-5-11 2-23q7-11 1'
    +'4 4q7 15 7 25q0 10-1 13q-1 3-3 8q-3 5-9 10q-6 5-25 10q-18 4-23 4q-4 0-19-4q-15-5-29-2q-15 3-21 2q-6 0-9-3q-3-3-5-10q-3-7-9-10q-6-2-7-3q-1-2 '
    +'4-16q4-15 5-27zM205 542q0-2 3-3q2-2 6-1q3 1 11 5q8 5 13 10q5 5 7 8q1 2 0 5q-2 2-1 4q0 2-1 3q-2 1-3-1q-1-1 0-3q0-1-4-2q-3-1-15-7q-11-7-14-11q'
    +'-3-4-2-7zM269 586q-9-8 9-8q19 1 30-1q10-2 16-2q6 0 18 3q11 4 13 8q2 4 5 7q3 4-1 5q-4 0-13-2q-9-2-25 1q-17 4-22 3q-6-1-13-4q-7-3-17-10z',
   muzzle:'M781 421q2-1-1 11q-2 12-7 19q-4 8-11 13q-6 6-12 9q-6 3-15 5q-9 3-25 2q-17-1-24-4q-7-3-11-7q-3-4-5-23q-2-18-1-21q1-4 5-7q4-3 24-9q19-5 27-5q8'
    +'-1 18 2q9 3 20 9q12 6 14 7q2 0 4-1z',
   blaze:'M778 437q-2 5-6 5q-3-1-2-5q1-4 1-13q0-9-8-41q-7-33-8-55q0-22 1-23q1-1 3 0q2 0 4-2q2-3 3-2q2 0 4 5q2 5 4 13q2 8 6 38q3 29 3 44q0 14-1 23q-2 9'
    +'-4 13z',
   cheek:'M607 373q1-3 5-5q5-2 12 1q8 2 12 6q4 3 6 7q3 4 4 7q1 4 0 6q-1 3-3 5q-3 2-6 3q-3 0-12-3q-8-4-13-11q-5-6-6-9q0-3 1-7z',
   ear:'M746 158q4-5 6-3q1 2-1 10q-2 7-10 24q-7 16-10 18q-3 2-6-1q-3-3-3-4q0-2 9-20q10-19 15-24zM666 243q-6 4-9 0q-3-3-3-8q0-5 5-23q5-19 9-28q4-10 8'
    +'-16q3-6 7-9q3-4 7-4q3-1 5 1q2 2 3 5q1 2 1 9q0 8-4 24q-4 17-6 20q-2 2-8 5q-7 3-8 7q-1 3-1 8q0 5-6 9z',
   hoof:'M454 604q2 2 0 4q-2 1-10 1q-7 0-12 3q-5 2-26 5q-21 2-25-1q-4-4-8-8q-3-5-8-8q-5-3-8-7q-3-3-5-10q-2-6 0-15q2-9 5-13q3-5 8-9q6-4 11-7q6-3 16-5q'
    +'11-1 12 1q1 3 0 23q-2 21 4 25q7 3 11 12q5 9 11 10q6 1 14-1q8-2 10 0z',
   mane:'M694 182q2-2 9 2q7 4 19 15q12 11 28 20q17 9 21 13q5 5 10 14q5 9 6 14q0 5 0 11q-1 6-4 18q-3 12-5 21q-1 9-2 10q-2 1-3 0q-1-1-4-8q-3-7-6-6q-3 2'
    +'-6 1q-4-1-13 12q-8 14-12 17q-3 3-6 0q-3-3-6-19q-4-16-11-29q-7-13-13-22q-6-9-14-17q-7-7-10-8q-2-2-4-4q-1-3-1-6q0-3 1-7q2-4 4-6q2-2 7-4q6-2 10'
    +'-16q4-14 5-16zM625 233q2 2 2 7q1 4-2 11q-2 6-8 17q-5 10-13 24q-9 13-14 19q-4 6-20 17q-15 12-28 29q-14 17-16 17q-2 0-4-1q-1-1-2-10q-1-8-14 7q'
    +'-12 15-16 18q-4 3-6 1q-2-2-3-11q-1-10-12 3q-11 13-13 14q-1 0-3-2q-2-1-3-5q-1-3-8 2q-7 5-12 8q-4 4-19 21q-14 17-15 17q-2 0-4-1q-1-2-1-14q0-11'
    +'-9 1q-10 12-11 13q-2 1-3 0q-2-1-3-4q-1-3-2-18q0-14-4-26q-3-12-4-22q0-9 2-16q2-6 9-13q6-6 11-9q5-2 17-4q12-3 15-4q3-2 16-6q14-4 17-8q2-4 10-1'
    +'1q7-6 15-9q8-3 13-3q5 0 14-5q9-6 18-7q8-2 14-6q5-5 11-8q6-3 22-6q15-3 38-11q22-8 24-8q1 0 4 2zM194 358q6-1 13 1q6 2 8 5q3 3-9 15q-12 12-18 2'
    +'2q-5 9-8 17q-3 9-5 21q-3 12-3 24q0 11 2 23q1 12 4 23q3 10 9 20q6 10 12 15q6 4 23 14q18 9 20 11q3 3 7 16q5 12 4 14q-1 2-4 5q-3 2-5 1q-2 0-14-'
    +'12q-12-12-12-8q0 4-2 6q-2 2-5 4q-2 1-4 0q-3-1-14-14q-12-14-12-8q-1 7-4 10q-3 2-6 2q-3-1-26-35q-22-33-34-47q-12-14-16-22q-5-7-6-11q-1-4-1-10q'
    +'0-6 2-12q1-5 4-10q3-6 8-10q4-5 22-17q18-12 37-30q18-18 23-20q5-3 10-3z',
   maneshade:'M398 391q-3-1-2-4q1-2 10-7q8-5 25-9q17-4 23-13q7-9 11-13q5-3 31-13q26-9 38-15q13-7 20-8q7-1 10 0q3 1 5 3q2 1 2 5q0 3-4 7q-4 5-14 11q-10 6-30'
    +' 13q-21 8-45 14q-25 6-35 14q-11 9-17 12q-6 3-16 4q-9 0-12-1zM114 503q-11-13-4-13q8 1 12 3q4 2 5 6q2 5 1 11q-2 6-14-7zM222 561q12 6 8 6q-3 1-'
    +'6-1q-4-1-9-6q-5-5 7 1z',
   pen:'M80 475q-1-5-1-12q0-8 1-13q2-6 4-10q2-5 7-11q6-7 14-14q8-7 21-16q13-9 31-26q17-16 21-19q4-2 8-3q4-1 11-1q6 0 13 2q7 3 16-2q9-4 19-7q10-3 28-'
    +'3q17 0 29 2q11 2 25 7q14 4 18 4q3-1 5-3q3-1 5-5q2-4 9-11q7-7 12-9q4-3 12-4q8-2 28-9q19-7 27-16q8-9 12-12q4-3 13-5q9-2 13-2q5-1 13-5q8-5 16-6'
    +'q8-2 11-5q3-3 11-7q8-5 23-8q15-4 22-7q7-4 11-2q3 1 17-8q15-8 16-13q2-5 4-16q2-11 6-22q5-12 9-19q4-7 11-14q6-6 9-8q3-2 12-3q9-2 11-1q2 0 4 2q'
    +'2 1 6 6q4 4 6 6q2 1 7-3q5-4 11-6q5-3 8-4q3-1 10-1q8 0 12 2q4 2 7 7q4 5 5 8q1 3-1 9q-1 6-10 26q-8 20-7 20q2 1 5 3q3 3 15 10q13 6 18 10q4 4 8 '
    +'9q3 6 6 16q3 11 2 18q-1 7-6 24q-5 17-1 47q5 30 6 46q0 16 0 28q-1 11-6 24q-5 12-9 19q-4 6-13 14q-10 9-20 13q-10 4-23 5q-12 1-30-3q-18-3-27-7q'
    +'-10-3-20-8q-9-5-24-14q-15-10-20-12q-5-2-14 6q-9 8-12 13q-4 5-10 17q-7 13-9 20q-2 6-2 11q0 6 7 23q8 18 8 29q0 12-1 15q-1 3-5 8q-3 5-9 10q-6 5'
    +'-12 7q-6 3-14 4q-8 1-8 4q-1 4-6 6q-5 1-14 1q-8 0-22-5q-15-5-17-4q-3 0-5 2q-3 1-5 1q-2 0-7 0q-5 1-10 4q-4 2-28 6q-23 3-25 2q-3-1-6-5q-4-3-6-7'
    +'q-1-3-1-6q0-2-4-4q-3-1-14-3q-11-1-24 2q-12 3-20 4q-7 1-16-1q-10-3-20-9q-11-6-11 1q0 7-4 10q-4 3-8 4q-4 0-7-1q-2-1-10-8q-7-7-10-5q-3 3-6 4q-3'
    +' 1-7 0q-4-1-12-10q-7-8-12-4q-6 3-11 3q-5 0-8-2q-3-2-24-35q-22-33-26-38q-4-5-14-14q-11-10-15-17q-4-6-6-11zM178 487q0 9 6 24q7 16 12 22q5 7 18'
    +' 14q13 8 26 14q13 5 24 13q11 8 17 12q7 3 10 4q2 1 9 1q7 0 22-4q16-4 21-4q5 1 4-8q0-9 2-16q3-7 7-11q4-5 15-10q11-5 21-7q11-2 13 0q3 1 4 3q0 3'
    +'-1 14q-2 11-2 18q1 7 7 11q6 4 8 12q3 8 4 9q1 2 14 0q12-2 18-4q6-2 9-2q4 0 13 4q10 4 17 6q7 1 14-1q8-3 13-3q5 0 8-1q3-1 10-10q8-8 8-11q1-4 1-'
    +'10q0-6-6-19q-6-12-7-17q-2-5-2-16q0-12 4-20q3-8 11-22q8-15 15-24q7-9 13-13q7-4 8-6q1-1 4-1q2-1 11 1q9 2 16 6q7 3 15 8q8 6 21 13q14 6 29 11q16'
    +' 5 20 6q5 1 14 1q9 0 16-2q6-1 12-4q5-3 11-7q5-4 9-11q5-7 9-18q3-11 4-25q1-14 0-19q-2-6-3-22q-2-16-4-29q-3-13-3-19q0-6-6-6q-6 0-17 14q-10 15-'
    +'12 16q-2 1-5 0q-3 0-5-4q-3-3-6-17q-3-14-6-21q-3-6-10-20q-8-13-14-20q-7-7-6-7q0-1 6 2q6 4-3-6q-9-9-11-10q-3-1-4-3q0-3 0-6q0-3 1-7q2-4 9-8q8-4'
    +' 12-18q5-15 7-15q1 0 6 2q5 2 15 11q11 9 15 1q4-8 9-21q5-13 6-16q1-3-1-8q-2-5-6-7q-4-3-9-2q-6 1-14 6q-8 5-13 11q-5 6-6 6q-2 1-3 1q0-1-2-7q-2-'
    +'6-3-8q-2-3-6-5q-4-3-10-2q-6 1-14 8q-7 7-14 18q-6 11-9 20q-3 9-5 19q-1 10 0 13q1 2 3 4q2 3 1 6q-2 3-4 5q-2 2-3 9q-1 6-8 21q-7 16-12 24q-5 9-1'
    +'1 17q-7 8-24 21q-17 12-23 22q-7 10-14 19q-7 8-10 9q-3 1-6-1q-4-1-6-6q-3-5-15 8q-12 12-14 13q-2 1-6 0q-4-1-6-7q-2-7-10 3q-8 10-12 11q-4 0-7-2'
    +'q-4-3-8 0q-3 2-14 12q-10 11-19 21q-8 10-13 10q-5 0-7-7q-2-8-7-1q-4 7-8 8q-4 1-6-1q-3-2-4-5q-1-2-3-18q-1-17-5-31q-5-13-18-15q-14-2-26-6q-12-4'
    +'-21-6q-9-1-17-1q-9 0-16 2q-8 2-16 6q-8 3-15 7q-6 4-10 4q-3 0-8 4q-5 4-10 12q-6 7-11 19q-4 12-7 25q-2 14-2 22q0 9 2 13q1 5 1 15zM729 313q3 13'
    +' 9 3q6-10 9-14q3-3 5-4q2 0 5 0q2 0 5-2q4-2 6-3q2 0 5-9q3-8 4-16q1-7-1-13q-3-5-5-9q-3-5-21-14q-18-10-21-14q-4-4-6-7q-2-4-5-7q-4-4-9-9q-6-5-7-'
    +'4q-1 1-3 10q-3 8-4 12q-2 3-9 6q-6 3-7 4q-1 2-1 4q0 2 8 10q8 9 14 17q5 7 15 27q10 20 14 32zM667 243q3 3 0 5q-3 2-7 2q-4 0-7-4q-3-4-3-7q0-3 8 '
    +'0q7 2 9 4zM614 250q5-11 3-11q-2 0-10 5q-8 6-16 10q-9 4-28 9q-20 5-24 7q-5 3-10 8q-6 5-14 7q-8 2-17 7q-9 5-15 5q-6 1-12 3q-5 2-9 4q-3 3-8 10q'
    +'-4 8-7 11q-4 4-7 3q-3 0-7 0q-4 1-14 5q-10 4-17 5q-7 1-16 4q-9 3-12 6q-3 3-6 11q-3 8-2 17q1 9 4 16q2 7 2 17q1 10 3 9q1 0 7-7q6-6 8-7q2-1 5-1q'
    +'3 1 4 2q2 1 2 8q-1 7 1 7q1 1 12-11q12-12 24-23q13-11 15-10q1 0 4 4q2 3 7-3q4-5 11-11q6-5 8-5q2 0 3 2q2 1 2 7q-1 5 0 6q1 1 11-10q11-11 16-15q'
    +'6-5 8-4q2 1 4 2q2 2 3 7q0 5 2 4q2-1 13-15q11-14 20-21q9-7 14-13q5-6 18-28q12-23 17-33zM199 369q0-1-5 0q-4 0-7 2q-2 1-21 20q-20 19-39 32q-19 '
    +'14-23 20q-4 6-6 10q-1 5-1 8q0 4 1 8q1 3 3 8q3 5 20 22q16 18 32 41q15 24 17 20q2-3 4-5q1-2 3-3q2-1 4-1q3 0 5 2q3 1 7 7q4 6 8 10q4 4 6-2q3-7-6'
    +'-13q-9-6-12-9q-3-3-9-12q-6-9-9-18q-4-9-6-26q-2-17-2-31q0-13 3-29q4-16 7-22q2-6 6-12q4-6 12-16q8-10 8-11zM710 462q0 2-3 2q-3 0-7-2q-5-3-13-10'
    +'q-8-8-12-15q-4-7-4-9q1-3 2-3q1 1 6 7q5 7 9 12q5 5 13 11q8 5 9 7zM750 432q1 1 1 4q0 3-3 6q-3 3-7 3q-3 0-6-4q-2-3-1-6q1-3 5-5q3-1 6-1q3 1 5 3z'
    +'M403 606q8-2 9-2q0-1-2-7q-2-6-5-8q-3-2-5-2q-3 0-5-3q-2-4-1-23q0-19-6-18q-6 1-14 6q-7 4-10 8q-2 3-4 9q-1 5 1 12q3 7 11 11q9 4 12 9q4 5 7 7q3 '
    +'2 12 1z',
   lid:'M693 375q0 1-2 4q-3 3-9 6q-6 3-12 3q-6 0-9-1q-4-2-6-4q-3-3-5-7q-1-4-2-11q0-6 1-9q1-3 3-4q1-1 3 1q2 1 2 8q0 7 3 12q4 5 10 5q6 0 12-3q6-3 8-2q'
    +'2 1 3 2z',
   rtack:'M275 337q5-2 10-2q5 0 40 6q34 6 35 8q1 3 0 18q-1 16 4 31q5 15 6 21q0 7 3 7q2 0 4 3q2 3 1 32q-2 29-3 33q-1 4-5 8q-4 4-22 9q-17 5-18 6q0 2 0 1'
    +'3q1 12-1 14q-2 2-5 3q-2 1-7 0q-6 0-9-3q-4-3-7-17q-3-15-8-17q-5-2-10-2q-4 0-19 5q-16 5-18 3q-3-1-7-6q-5-6-7-14q-3-8-1-32q1-24 6-50q5-26 8-35q'
    +'3-9 7-18q5-9 12-15q6-7 11-9z',
   trim:'M278 340q6-3 10-2q4 0-4 4q-7 5-11 10q-4 5-9 16q-4 10-9 28q-5 18-8 38q-3 19 0 21q2 1 56 1q55 1 59-21q4-21 5-15q0 6 2 9q2 3 0 14q-2 12 2 14q4 '
    +'1 4 7q0 5-1 11q-1 6-5 7q-4 1-5 11q0 9-4 10q-4 0-4-9q0-10-1-11q-1-1-16 0q-14 0-33-1q-20-1-40-1q-21 0-23 2q-1 1-2 9q0 8-1 9q-2 0-3-1q-1-1-1-10'
    +'q0-9-2-11q-2-2-1-12q0-10 3-14q2-4 4-18q1-14 6-33q4-18 7-26q3-8 7-16q4-8 8-12q4-4 10-8z',
   zig:'M373 475q1 2-1 3q-1 1-7-6q-6-6-15 2q-9 7-16 0q-6-8-14-1q-8 7-14 0q-6-8-14-1q-7 8-15 0q-7-7-15 0q-8 7-14-1q-6-8-10-4q-4 5-4 3q-1-2 4-8q4-5 10'
    +' 2q6 8 15 1q8-7 15 0q7 8 15 1q8-8 14 0q5 7 13 0q8-7 15 1q6 7 16 0q9-8 16-1q6 6 6 9z',
   rpen:'M324 551q-3 1-10 0q-7-2-10-4q-3-2-5-10q-2-9-3-17q-1-7-7-9q-7-3-11-2q-4 1-12 4q-8 3-14 4q-7 1-5 3q2 3-1 3q-2 0-4-1q-3-1-7-7q-5-5-5-7q0-2-3-7q'
    +'-2-6-3-16q-1-11 2-33q2-23 4-37q2-15 7-32q5-17 2-17q-4 1-4 0q0 0 3-7q4-7 10-12q5-6 12-10q7-5 11-6q3-2 11-2q8 0 21 2q13 2 30 6q16 5 17 6q1 1 6'
    +'-3q5-3 7-3q2 0 6 5q4 4 1 11q-4 6-5 8q-1 3 1 13q1 11 4 18q2 7 2 17q1 10 3 9q1 0 4-3q2-3 3-4q1 0 3 5q1 5 5 10q4 5 4 10q0 5-2 6q-2 0-4 0q-1 0-2'
    +'-2q0-1-2-7q-1-6-2-6q-1 0-1 2q-1 2-1 23q1 21 0 31q-1 9-3 14q-2 5-4 7q-2 2-5 4q-3 1-13 3q-9 2-14 4q-6 2-6 4q-1 1-2 13q-1 13-4 15q-2 3-5 4zM241'
    +' 499q3 6 5 7q2 0 5 0q3-1 10-3q6-3 13-4q7-1 13-1q6 1 17 6q11 5 15 5q4 1 14-3q9-4 17-6q9-2 12-3q3-1 4-4q1-3 2-21q1-17 1-24q-1-8-5-10q-3-3-5-7q'
    +'-1-4-2-9q0-5-5-21q-5-15-5-20q1-4 0-12q0-8-10-10q-10-1-32-7q-22-5-25-4q-4 1-9 5q-5 4-9 6q-3 2-7 10q-4 8-6 15q-2 7-6 28q-4 21-4 29q0 7-2 24q-2'
    +' 16-1 22q2 7 5 12zM317 539q3 0 4-6q2-6 1-8q0-2-1-3q-2-1-6-1q-4 0-5 2q-1 1 0 7q1 6 2 7q2 1 5 2z',
   ctack:'M434 386q1-2 9-7q8-6 10-4q2 2 2 6q0 5 1 7q1 1 6-5q5-6 6-6q2 0 3 2q2 2 9 20q6 18 12 29q5 10 14 22q8 12 17 20q9 8 14 10q6 2 9 0q4-3 6-3q2 0 8-'
    +'9q6-10 7-11q1-1 2 1q1 1 2 7q0 7-2 14q-1 8-9 23q-7 15-11 20q-4 5-10 7q-6 3-13 0q-6-2-16-8q-9-7-16-16q-8-8-18-22q-10-14-20-34q-10-19-16-37q-7-'
    +'18-7-21q-1-3 1-5zM546 483q-1 2 2 3q3 1 4-2q0-3-2-3q-2 0-4 2z',
   cpen:'M551 535q-6 7-7 7q-2 0-4-3q-2-4-5-4q-3 1-11-2q-9-3-12-5q-4-3-11-8q-6-6-15-17q-9-11-26-37q-17-26-24-42q-6-16-7-17q-1 0-3 1q-2 1-3-3q-2-4 3-8q'
    +'4-3 6-8q3-5 10-10q8-5 9-5q2-1 3 0q2 1 4 5q1 4 9-4q7-8 14-2q7 7 8 13q1 5 0 6q-2 1-6 2q-5 0-4 3q0 2 6 14q6 12 15 27q10 15 19 25q10 9 16 12q6 3'
    +' 12 0q6-2 9-6q2-4 3-8q0-3 1-6q2-2 5-7q4-4 11 2q7 6 4 10q-3 4-3 9q-1 5-3 15q-2 9-10 25q-7 16-7 18q1 2-6 8zM442 391q-1 0-2 1q-1 2 4 17q6 14 26'
    +' 47q20 33 28 42q7 8 12 12q5 4 9 7q5 3 10 4q5 2 10-5q4-6 8-14q3-8-9-12q-11-5-21-13q-11-9-24-30q-14-21-22-37q-8-15-12-13q-4 3-6 3q-3 1-5-1q-2-'
    +'2-4-5q-1-3-2-3z'
  }
 };
 const PEN='var(--pet-ink,#1B1816)',PAINT={coat:'var(--pet-coat)',shade:'var(--pet-shade)',muzzle:'var(--pet-muzzle)',ear:'var(--pet-muzzle)',
  blaze:'#FBF3E4',cheek:'#EE9C86',hoof:'#7A5C49',mane:'var(--pet-mane)',maneshade:'var(--pet-maneshade,var(--pet-mane))',glint:'#FFFFFF',
  rtack:'var(--pet-harness)',rshade:'#000000',trim:'#FFF1D0',zig:'#3E6E9E',ctack:'var(--pet-harness)',cshade:'#000000',bell:'#F2C04E'};
 const SOFT={cheek:.55,rshade:.2,cshade:.2},BLANKET=['rtack','rshade','trim','zig','rpen'],COLLAR=['ctack','cshade','cpen','bell'];
 function svg({title='Your companion',pose='stand'}={}){
  // 72 x 64 box; the ground is y = 60; the pony faces right. Mirroring is done by the wrapper, never here.
  const still=STILL[pose]||STILL.stand,part=key=>`<path d="${still[key]}" fill="${PAINT[key]||PEN}"${SOFT[key]?` opacity="${SOFT[key]}"`:''}/>`;
  const some=keys=>keys.filter(key=>still[key]).map(part).join(''),body=Object.keys(still).filter(key=>!BLANKET.includes(key)&&!COLLAR.includes(key));
  const label=String(title).replace(/[<>&"]/g,'');
  return `<svg class="pet-svg" viewBox="0 0 72 64" role="img" aria-label="${label}" focusable="false"><g transform="scale(.1)" fill-rule="evenodd">`
   +`<g class="pet-body">${some(body)}</g><g class="pet-blanket">${some(BLANKET)}</g><g class="pet-collar">${some(COLLAR)}</g></g></svg>`;
 }
 const object=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},
   text=v=>typeof v==='string'?v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim().slice(0,120):'',
   escape=v=>String(v).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
 const FALLBACKS={trot:'walk',lie:'sleep',read:'stand',eat:'stand',cheer:'stand',flag:'stand',fall:'stand',held:'stand'},
   media=new WeakMap(),
   hydrations=new WeakMap(),
   effective=new WeakMap(),
   originals=new WeakMap(),
   themePacks=new WeakMap();
 const original=pack=>originals.get(pack)||pack;
 function selectedLayer(own,id){const layers=object(own.adjustments),key='pack:'+id;return Object.hasOwn(layers,key)?object(layers[key]):{};}
 function effectivePack(pack,layer){
  const flags=object(layer.poses),
    disabled=POSES.filter(pose=>pose!=='stand'&&Object.hasOwn(flags,pose)&&flags[pose]===false&&Object.hasOwn(pack.poses,pose)),
    key=disabled.join('|');
  if(!key)return pack;
  const cached=effective.get(pack);if(cached?.key===key)return cached.pack;
  const poses={...pack.poses};for(const pose of disabled)delete poses[pose];
  const value={...pack,poses};originals.set(value,pack);effective.set(pack,{key,pack:value});return value;
 }
 function identity(data={},hydratedPack=null){
  const d=object(data),
    pet=object(d.pet&&typeof d.pet==='object'?d.pet:d),
    settings=object(d.settings),
    own=object(settings.makeYourOwn),
    active=object(own.pet),
    installed=object(own.installed),
    row=Object.hasOwn(installed,active.id)?object(installed[active.id]):{},
    wrapped=object(hydratedPack),
    candidate=object(original(object(wrapped.pack||hydratedPack))),
    scoped=Object.hasOwn(d,'settings'),
    layer=scoped?selectedLayer(own,active.id):{},
    gift=themePacks.get(candidate);
  const selected=scoped?
    typeof active.id==='string'&&/^[a-z0-9][a-z0-9._-]{0,99}$/i.test(active.id)&&!['__proto__','constructor','prototype'].includes(active.id)&&row.kind==='pet'&&row.id===active.id&&!!text(row.name):
    candidate.format==='chpet'&&!gift,
    valid=selected&&
      !gift&&
      candidate.format==='chpet'&&
      Array.isArray(candidate.size)&&
      candidate.size.length===2&&
      candidate.size.every(n=>Number.isFinite(n)&&n>0)&&
      !!object(candidate.assets)[object(candidate.poses).stand]&&
      (!wrapped.id||!scoped||wrapped.id===row.id)&&
      (!scoped||text(candidate.name)===text(row.name)),
    pack=valid?candidate:null;
  const sourceName=selected?text(scoped?row.name:candidate.name):'',name=selected?text(object(layer.pet).name)||sourceName||'Biscuit':active.id?'Biscuit':text(pet.name)||'Biscuit';
  return {
    name,
    sourceName,
    id:selected&&scoped?row.id:null,
    kind:selected?'companion':'pony',
    custom:!!pack,
    pack:pack?
      effectivePack(pack,layer):
      !selected&&gift&&!settings.sceneTheme&&gift===object(own.theme).id&&Array.isArray(candidate.size)&&!!object(candidate.assets)[object(candidate.poses).stand]?
        candidate:
        null,
    motion:selected&&['gentle','still','off'].includes(layer.motion)?layer.motion:'gentle',
    enabled:pet.enabled!==false,
    coat:Object.hasOwn(COATS,pet.coat)?pet.coat:'oat',
    harness:Object.hasOwn(HARNESS,pet.harness)?pet.harness:'red',
    gear:['full','collar','none'].includes(pet.gear)?pet.gear:'full'
  };
 }
 function customPose(pack,value='stand'){
   const poses=object(pack?.poses);
   return Object.hasOwn(poses,value)?value:Object.hasOwn(FALLBACKS,value)&&Object.hasOwn(poses,FALLBACKS[value])?FALLBACKS[value]:'stand';
 }
 function customDrawing(pack,value='stand',face='right',still=false){
  if(!pack||!Array.isArray(pack.size)||pack.size.length!==2||!pack.size.every(n=>Number.isFinite(n)&&n>0))return null;
  let pose=customPose(pack,value),asset=object(pack.assets)[object(pack.poses)[pose]];if(!asset||typeof asset!=='object')return null;
  if(still&&asset.animated&&!asset.svg){pose='stand';asset=object(pack.assets)[object(pack.poses).stand];if(!asset||typeof asset!=='object')return null;}
  let urls=media.get(asset);
  if(!urls){
    let moving;
    if(typeof asset.svg==='string'&&asset.svg)
      moving='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(asset.svg);
    else if(/^image\/(?:png|webp|gif)$/.test(asset.type)&&typeof asset.data==='string'&&/^[A-Za-z0-9+/=\s]+$/.test(asset.data))moving='data:'+asset.type+';base64,'+asset.data;else return null;
    urls={
      moving,
      still:asset.svg?
        'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(asset.still||asset.svg):
        (/^(?:data:image\/(?:png|webp|gif);base64,[A-Za-z0-9+/=\s]+|data:image\/svg\+xml;charset=utf-8,%3[cC]svg(?:%20|%3[eE])[^\s]*)$/.test(asset.firstFrame||''))?asset.firstFrame:moving
    };
    media.set(asset,urls);
  }
  return {pose,src:still?urls.still:urls.moving,width:pack.size[0],height:pack.size[1],ground:pack.ground,mirror:face!==pack.faces};
 }
 function drawing(data={},hydratedPack=null,{pose='stand',face='right',still=true}={}){
  const p=identity(data,hydratedPack),custom=customDrawing(p.pack,pose,face,still||p.motion!=='gentle');
  if(custom)return `<img class="pet-svg" src="${escape(custom.src)}" width="${custom.width}" height="${custom.height}" alt="${escape(p.name)}" draggable="false" decoding="async" style="width:100%;height:100%;object-fit:contain;transform:scaleX(${custom.mirror?-1:1})">`;
  if(p.kind==='companion')return placeholder();
  const coat=COATS[p.coat],paint=Object.entries(coat).filter(([key])=>key!=='label').map(([key,value])=>'--pet-'+key+':'+value).join(';')+';--pet-harness:'+HARNESS[p.harness];
  return svg({title:p.name,pose}).replace('<svg ',`<svg style="${paint}" `);
 }
 function placeholder(){return '<svg class="pet-svg" viewBox="0 0 72 64" role="img" aria-label="Companion" focusable="false"><circle cx="36" cy="30" r="22" fill="#E5E3DE" stroke="#8A8880" stroke-width="1.5"/><g fill="#8A8880"><circle cx="27" cy="30" r="2"/><circle cx="36" cy="30" r="2"/><circle cx="45" cy="30" r="2"/></g></svg>';}
 function lookMode(state={},preferred='light'){
  const ready=state.lookStatus==='ready',
    look=object(state.look),
    wanted=preferred==='dark'?'dark':'light',
    custom=look.kind==='theme',
    modes=!ready?[]:custom?[...new Set((Array.isArray(look.modes)?look.modes:[]).filter(value=>['light','dark'].includes(value)))]:['light','dark'];
  return {
    ready,
    modes,
    mode:!ready?null:!custom?wanted:modes.includes(wanted)?wanted:modes.includes(look.mode)?look.mode:modes[0]||(['light','dark'].includes(look.mode)?look.mode:null)
  };
 }
 const clearHydration=store=>{if(store&&typeof store==='object')hydrations.delete(store);};
 async function hydrate(data,{store,read=root.ReservePacks?.readLocal,runtime=root.chrome?.runtime}={}){
  const p=identity(data);
  if(!p.id||!store?.owner){clearHydration(store);return null;}
  const key=JSON.stringify([store.owner.origin,store.owner.accountId,p.id,p.sourceName]),current=()=>{
    const selected=identity(store.get?store.get():data);
    return selected.id===p.id&&selected.sourceName===p.sourceName&&JSON.stringify([store.owner?.origin,store.owner?.accountId,p.id,p.sourceName])===key;
  };
  let cached=hydrations.get(store);
  if(!cached||cached.key!==key){
    cached={key,pending:null};
    hydrations.set(store,cached);
    cached.pending=(async()=>{
      let pack;
      if(typeof read==='function'){const result=await read(p.id,{store});pack=result?.id===p.id&&result?.kind==='pet'?identity(data,result).pack:null;}
      else if(typeof runtime?.sendMessage==='function'){
        const reply=await runtime.sendMessage({type:'ch-companion',op:'read',owner:store.owner}),selected=reply?.ok===true?identity(reply.data,reply.pack):null;
        pack=selected?.id===p.id?identity(data,reply.pack).pack:null;
      }
      return pack||null;
    })();
  }
  let pack;
  try{pack=await cached.pending;}catch(error){if(hydrations.get(store)===cached)hydrations.delete(store);throw error;}
  if(!pack||!current()||hydrations.get(store)!==cached){if(hydrations.get(store)===cached)hydrations.delete(store);return null;}
  return original(pack);
 }
 function observe(listener,{runtime=root.chrome?.runtime,events=root.chrome?.storage?.onChanged,look=false}={}){
  let dead=false,revision=0;const emit=value=>{if(!dead)listener(value);};
  // quiet: a change of this browser's appearance record (Light/Dark, scene, motion...) cannot change whose companion or
  // look it is, so what was verified stays shown until the new answer replaces it (no "loading", no disabled controls)
  async function refresh(quiet=false){
   const turn=++revision,empty={status:'loading',lookStatus:look?'loading':'idle',data:null,pack:null,look:null};if(quiet!==true)emit(empty);
   if(typeof runtime?.sendMessage!=='function'){emit({...empty,status:'error',lookStatus:look?'error':'idle'});return;}
   const replies=await Promise.allSettled([
     Promise.resolve().then(()=>runtime.sendMessage({type:'ch-companion',op:'read'})),
     ...(look?[Promise.resolve().then(()=>runtime.sendMessage({type:'ch-look',op:'read'}))]:[])
   ]);
   if(dead||turn!==revision)return;
   const reply=replies[0].status==='fulfilled'?replies[0].value:null,result={...empty,status:'error',lookStatus:look?'error':'idle'};
   if(reply?.ok===true&&reply.data?.pet&&typeof reply.data.pet==='object'&&!Array.isArray(reply.data.pet)){
     const p=identity(object(reply.data),reply.pack),
       row=p.id?{id:p.id,name:p.sourceName,kind:'pet'}:null,
       flags=object(selectedLayer(object(object(reply.data.settings).makeYourOwn),p.id).poses),
       poses={};
     for(const pose of POSES)if(pose!=='stand'&&Object.hasOwn(flags,pose)&&flags[pose]===false)poses[pose]=false;
     result.status='ready';
     result.data={
       pet:{name:p.name,enabled:p.enabled,coat:p.coat,harness:p.harness,gear:p.gear},
       settings:{makeYourOwn:{pet:row,installed:row?{[row.id]:row}:{},adjustments:row?{['pack:'+row.id]:{pet:{name:p.name},poses,motion:p.motion}}:{}}}
     };
     result.pack=p.pack?original(p.pack):null;
   }
   const label=replies[1]?.status==='fulfilled'?replies[1].value:null;
   if(label?.ok===true&&Object.hasOwn(label,'look')&&(label.look===null||label.look&&typeof label.look==='object'&&!Array.isArray(label.look)&&['builtin','theme','scene'].includes(label.look.kind))){
     result.lookStatus='ready';
     if(label.look)
       result.look={
         id:text(label.look.id),
         name:text(label.look.name),
         kind:label.look.kind,
         preview:typeof label.look.preview==='string'?label.look.preview:'',
         modes:[...new Set((Array.isArray(label.look.modes)?label.look.modes:[]).filter(mode=>['light','dark'].includes(mode)))],
         mode:['light','dark'].includes(label.look.mode)?label.look.mode:null
       };
   }
   emit(result);
  }
  const changed=(changes,area)=>{
    if(area!=='local')return;
    const keys=Object.keys(changes);
    if(keys.some(key=>key.startsWith('reserve:v1:')||['reserve:packs','reserve:packs:receipts'].includes(key)))void refresh();else if(look&&keys.includes('reserve:appearance'))void refresh(true);
  },message=value=>{if(value?.type==='ch-companion-changed')void refresh();};
  events?.addListener(changed);runtime?.onMessage?.addListener(message);void refresh();
  return {refresh,destroy(){dead=true;revision++;events?.removeListener(changed);runtime?.onMessage?.removeListener(message);}};
 }
 // A theme pack's own companion (the `companion` of a .chtheme, checked by the pet reader when the theme was installed).
 // It dresses Biscuit, and only while that theme is the one in use, no scene is on and the student has not chosen a
 // companion of their own. Switching or removing the theme drops it with the theme.
 function themePack(id,pack){if(typeof id!=='string'||!id||!pack||typeof pack!=='object'||pack.format!=='chpet')return null;themePacks.set(pack,id);return pack;}
 const api={COATS,HARNESS,POSES,svg,identity,drawing,placeholder,lookMode,customPose,customDrawing,hydrate,clearHydration,themePack,observe};
 root.ReservePetArt=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
