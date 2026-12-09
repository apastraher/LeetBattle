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
    StringBuilder out=new StringBuilder();String[] orbitals="1s 2s 2p 3s 3p 4s 3d 4p 5s 4d 5p 6s 4f 5d 6p 7s 5f 6d 7p".split(" ");
    while(s.hasNext()){String name=s.next();if(name.equals("Exit"))break;int z=s.nextInt();if(z==0){out.append("1s0\n");continue;}
      boolean first=true;for(String o:orbitals){if(z==0)break;int cap=o.endsWith("s")?2:o.endsWith("p")?6:o.endsWith("d")?10:14;
        int n=Math.min(z,cap);z-=n;if(!first)out.append(' ');first=false;out.append(o).append(n);}out.append('\n');}System.out.print(out);}}