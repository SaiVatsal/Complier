import com.android.tools.build.bundletool.BundleToolMain;
import java.util.Arrays;
import java.util.Objects;

// bundletool 1.18.3 requires a real Console for interactive password entry.
// Read the process-scoped variable here so no password appears in argv or a file.
class BuildApks {
    public static void main(String[] args) throws Exception {
        String[] flags = Arrays.copyOf(args, args.length + 1);
        flags[args.length] = "--ks-pass=pass:" + Objects.requireNonNull(System.getenv("COMPLIERZ_STORE_PASSWORD"));
        BundleToolMain.main(flags);
    }
}
