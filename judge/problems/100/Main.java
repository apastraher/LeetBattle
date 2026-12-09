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
    StringBuilder out=new StringBuilder();int c=s.nextInt(); while(c-->0){int n=s.nextInt(),steps=0;
    if(n%1111==0){out.append("8\n");continue;}
    while(n!=6174){int[] freq=new int[10];for(int i=0;i<4;i++){freq[n%10]++;n/=10;}
      int lo=0,hi=0;for(int d=0;d<10;d++)for(int k=0;k<freq[d];k++)lo=lo*10+d;
      for(int d=9;d>=0;d--)for(int k=0;k<freq[d];k++)hi=hi*10+d;
      n=hi-lo;steps++;}out.append(steps).append('\n');}System.out.print(out);}}