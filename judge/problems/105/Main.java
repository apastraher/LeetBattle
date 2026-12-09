import java.util.*; public class Main { 
static long[] mobile(Scanner s,long a,long b,long c,long d){boolean ok=true;
  if(a==0){long[] l=mobile(s,s.nextLong(),s.nextLong(),s.nextLong(),s.nextLong());a=l[0];ok&=l[1]==1;}
  if(c==0){long[] r=mobile(s,s.nextLong(),s.nextLong(),s.nextLong(),s.nextLong());c=r[0];ok&=r[1]==1;}
  return new long[]{a+c,ok&&a*b==c*d?1:0};}
static boolean vampire(char[] digits,int pos,long n,int half){
  if(pos==digits.length){if(digits[0]=='0'||digits[half]=='0')return false;long a=0,b=0;
    for(int i=0;i<half;i++){a=a*10+digits[i]-'0';b=b*10+digits[half+i]-'0';}
    return a*b==n&&!(a%10==0&&b%10==0);}
  boolean[] used=new boolean[10];for(int i=pos;i<digits.length;i++){int d=digits[i]-'0';if(used[d])continue;used[d]=true;
    char tmp=digits[pos];digits[pos]=digits[i];digits[i]=tmp;
    boolean ok=vampire(digits,pos+1,n,half);tmp=digits[pos];digits[pos]=digits[i];digits[i]=tmp;if(ok)return true;}return false;}

    public static void main(String[] args){Scanner s=new Scanner(System.in);s.useLocale(Locale.US);
    StringBuilder out=new StringBuilder();String[] days={"MARTES","MIERCOLES","JUEVES","VIERNES","SABADO","DOMINGO"};
    while(s.hasNextBigDecimal()){java.math.BigDecimal[] v=new java.math.BigDecimal[6];v[0]=s.nextBigDecimal();if(v[0].signum()<0)break;
      int min=0,max=0,nmin=1,nmax=1;java.math.BigDecimal sum=v[0];
      for(int i=1;i<6;i++){v[i]=s.nextBigDecimal();sum=sum.add(v[i]);
        int cm=v[i].compareTo(v[min]),cx=v[i].compareTo(v[max]);
        if(cm<0){min=i;nmin=1;}else if(cm==0)nmin++;
        if(cx>0){max=i;nmax=1;}else if(cx==0)nmax++;}
      out.append(nmax>1?"EMPATE":days[max]).append(' ').append(nmin>1?"EMPATE":days[min]).append(' ')
        .append(v[5].multiply(java.math.BigDecimal.valueOf(6)).compareTo(sum)>0?"SI\n":"NO\n");}System.out.print(out);}}