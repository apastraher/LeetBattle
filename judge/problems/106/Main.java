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
    StringBuilder out=new StringBuilder();String[] prefixes={"0","380","50","539","560","70","759","850","890"};
    String[] countries={"EEUU","Bulgaria","Inglaterra","Irlanda","Portugal","Noruega","Venezuela","Cuba","India"};
    while(s.hasNext()){String code=s.next();if(code.equals("0"))break;int len=code.length()<=8?8:13;
      while(code.length()<len)code="0"+code;int sum=0;
      for(int i=0;i<len;i++)sum+=(code.charAt(i)-'0')*((len-1-i)%2==0?1:3);
      if(sum%10!=0){out.append("NO\n");continue;}out.append("SI");
      if(len==13){String country="Desconocido";for(int i=0;i<prefixes.length;i++)if(code.startsWith(prefixes[i]))country=countries[i];out.append(' ').append(country);}out.append('\n');}System.out.print(out);}}